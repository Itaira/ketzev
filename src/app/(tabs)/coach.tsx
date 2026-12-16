import { fetch as streamingFetch } from 'expo/fetch';
import { router } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { SymbolView, type SFSymbol } from 'expo-symbols';
import { KeyboardAvoidingView, Pressable, ScrollView, TextInput, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, FadeInDown, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { buildSystemInstruction, chosenModel, sendToCoach } from '@/coach';
import { Block, Button, Header, IconButton, Label, Row } from '@/design/components';
import { Glass } from '@/design/gfx/Glass';
import { TrackField } from '@/design/gfx/TrackField';
import { Txt, useTheme } from '@/design/theme';
import { ease, hero, radius, space, type as typeScale } from '@/design/tokens';
import type { ChatMessage, Proposal } from '@/domain/types';
import { makeT, type T } from '@/i18n';
import { currentZones, projection } from '@/plan';
import { actions, getState, useApp } from '@/state/store';

let seq = 0;
const newId = (p: string) => `${p}-${Date.now()}-${seq++}`;

function newMessage(role: ChatMessage['role'], text: string): ChatMessage {
  return { id: newId(role === 'user' ? 'u' : 'c'), role, text, at: Date.now() + (role === 'coach' ? 1 : 0), proposals: role === 'coach' ? [] : undefined };
}

export default function CoachScreen() {
  const { c, lang, font } = useTheme();
  const t = makeT(lang);
  const insets = useSafeAreaInsets();
  const chat = useApp((s) => s.chat);
  const hasKey = useApp((s) => s.hasKey);
  const noteSeen = useApp((s) => s.settings.coachNoteSeen);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => () => abort.current?.abort(), []);

  const send = async (raw: string) => {
    const body = raw.trim();
    if (!body || busy) return;
    const state = getState();
    const key = await actions.readApiKey();
    if (!key || !state.plan) return;

    setText('');
    setBusy(true);
    const history = [...state.chat];
    const userMsg = newMessage('user', body);
    actions.addChat(userMsg);
    let reply = newMessage('coach', '');
    actions.addChat(reply);

    const controller = new AbortController();
    abort.current = controller;
    try {
      const system = buildSystemInstruction({
        state: state.plan,
        runs: state.runs,
        zones: currentZones(state.plan),
        profile: state.profile,
        today: state.today,
        lang,
        projection: projection(state.plan, state.runs),
      });
      const events = sendToCoach({
        apiKey: key,
        model: chosenModel(state.settings.model),
        system,
        history: [...history, userMsg],
        state: state.plan,
        lang,
        fetchImpl: streamingFetch as unknown as typeof fetch,
        signal: controller.signal,
      });
      for await (const ev of events) {
        if (ev.type === 'text') {
          reply = { ...reply, text: reply.text + ev.delta };
        } else if (ev.type === 'action') {
          const proposal: Proposal = { id: newId('p'), action: ev.action, status: 'pending', summary: ev.summary };
          reply = { ...reply, proposals: [...(reply.proposals ?? []), proposal] };
        } else if (ev.type === 'error') {
          reply = { ...reply, text: reply.text ? `${reply.text}\n\n${ev.message}` : ev.message, error: !reply.text };
        }
        actions.updateChat(reply, false);
      }
    } catch {
      reply = { ...reply, text: reply.text || '…', error: true };
    } finally {
      actions.updateChat(reply, true);
      setBusy(false);
      abort.current = null;
    }
  };

  const decide = (message: ChatMessage, proposal: Proposal, accept: boolean) => {
    let next: Proposal;
    if (!accept) {
      next = { ...proposal, status: 'dismissed' };
    } else if (proposal.action.type === 'saveRecipe') {
      actions.saveRecipe(proposal.action.recipe);
      next = { ...proposal, status: 'applied' };
    } else {
      const result = actions.applyPlanAction(proposal.action);
      next = result.ok ? { ...proposal, status: 'applied' } : { ...proposal, status: 'blocked', blockedReason: result.reason };
    }
    actions.updateChat({ ...message, proposals: message.proposals?.map((p) => (p.id === proposal.id ? next : p)) }, true);
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: c.background }}>
      <ScrollView
        ref={scroll}
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingTop: insets.top + space.md, paddingHorizontal: space.lg, paddingBottom: space.xl }}
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <Header
          title={t('tabCoach')}
          right={chat.length > 0 ? <IconButton icon="trash" label={t('resetApp')} color={c.muted} onPress={() => actions.clearChat()} /> : undefined}
        />

        {!hasKey ? <Welcome t={t} noteSeen onAsk={() => router.push('/settings')} needsKey /> : null}

        {hasKey && chat.length === 0 ? <Welcome t={t} noteSeen={noteSeen} onAsk={send} /> : null}

        {chat.map((m) => (
          <Message key={m.id} message={m} t={t} busy={busy} onDecide={decide} />
        ))}
        {busy && chat[chat.length - 1]?.text === '' ? <Typing label={t('thinking')} /> : null}
      </ScrollView>

      {hasKey ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'flex-end',
            gap: space.sm,
            paddingHorizontal: space.lg,
            paddingTop: space.sm,
            paddingBottom: insets.bottom + 64,
            borderTopWidth: 1,
            borderTopColor: c.hairline,
            backgroundColor: c.background,
          }}>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={t('coachPlaceholder')}
            placeholderTextColor={c.muted}
            multiline
            style={{
              flex: 1,
              minHeight: 48,
              maxHeight: 140,
              paddingHorizontal: space.md,
              paddingVertical: space.md,
              borderRadius: radius.control,
              backgroundColor: c.surface,
              color: c.text,
              fontFamily: font.regular,
              fontSize: typeScale.body,
              textAlign: lang === 'he' ? 'right' : 'left',
            }}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('continue')}
            disabled={busy || !text.trim()}
            onPress={() => send(text)}
            style={{
              width: 48,
              height: 48,
              borderRadius: radius.control,
              backgroundColor: c.text,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: busy || !text.trim() ? 0.35 : 1,
            }}>
            <Txt variant="heading" color={c.background}>
              ↑
            </Txt>
          </Pressable>
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

/**
 * The coach's replies are set as text across the full width, not as bubbles on
 * opposite sides, so there is nothing to mirror in Hebrew. The runner's own
 * message sits in a tinted block.
 */
function Message({
  message,
  t,
  busy,
  onDecide,
}: {
  message: ChatMessage;
  t: T;
  busy: boolean;
  onDecide: (m: ChatMessage, p: Proposal, accept: boolean) => void;
}) {
  const { c } = useTheme();
  if (message.role === 'user') {
    return (
      <Block style={{ marginTop: space.lg, paddingVertical: space.md }}>
        <Txt variant="bodyStrong">{message.text}</Txt>
      </Block>
    );
  }
  return (
    <View style={{ marginTop: space.md, gap: space.md }}>
      {message.text ? <Txt color={message.error ? c.muted : undefined}>{message.text}</Txt> : null}
      {message.proposals?.map((p) => (
        <Animated.View
          key={p.id}
          entering={FadeInDown.duration(ease.enter)}
          style={{
            borderWidth: 1,
            borderColor: p.status === 'pending' ? c.signal : c.hairline,
            backgroundColor: c.surface,
            borderRadius: radius.block,
            borderCurve: 'continuous',
            padding: space.lg,
            gap: space.md,
            overflow: 'hidden',
          }}>
          <View style={{ position: 'absolute', top: 0, bottom: 0, start: 0, width: 4, backgroundColor: p.status === 'blocked' ? c.warn : c.signalFill }} />
          <Row style={{ gap: space.sm }}>
            <SymbolView name={p.action.type === 'saveRecipe' ? 'fork.knife' : 'arrow.triangle.swap'} size={16} tintColor={c.signal} />
            <Label color={c.signal}>{t('proposal')}</Label>
          </Row>
          <Txt variant="heading">{p.summary}</Txt>
          {p.status === 'pending' ? (
            <Row>
              <Button label={t('apply')} kind="solid" disabled={busy} onPress={() => onDecide(message, p, true)} style={{ flex: 1 }} />
              <Button label={t('dismiss')} disabled={busy} onPress={() => onDecide(message, p, false)} style={{ flex: 1 }} />
            </Row>
          ) : (
            <Txt variant="label" muted>
              {p.status === 'applied' ? t('applied') : p.status === 'dismissed' ? t('dismissed') : t('blockedBy', { reason: p.blockedReason ?? '' })}
            </Txt>
          )}
        </Animated.View>
      ))}
    </View>
  );
}

const SUGGESTIONS: { key: 'coachSuggest1' | 'coachSuggest2' | 'coachSuggest3'; icon: SFSymbol }[] = [
  { key: 'coachSuggest1', icon: 'calendar' },
  { key: 'coachSuggest2', icon: 'fork.knife' },
  { key: 'coachSuggest3', icon: 'heart.text.square' },
];

/** The empty chat: what the coach is for, and three ways to start. */
function Welcome({ t, noteSeen, onAsk, needsKey }: { t: T; noteSeen: boolean; onAsk: (text: string) => void; needsKey?: boolean }) {
  const { width } = useWindowDimensions();
  const reduce = useReducedMotion();
  const height = 300;
  return (
    <View style={{ gap: space.md }}>
      <View style={{ height, borderRadius: radius.hero, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: hero.ink }}>
        <TrackField width={width - space.lg * 2} height={height} tint={hero.cobalt} energy={0.5} />
        <View style={{ flex: 1, padding: space.xl, justifyContent: 'flex-end', gap: space.sm }}>
          <SymbolView name="text.bubble.fill" size={34} tintColor={hero.electric} />
          <Txt color={hero.text} variant="title">
            {t('coachIntro')}
          </Txt>
        </View>
      </View>
      {needsKey ? (
        <Block style={{ gap: space.md }}>
          <Txt muted>{t('coachNoKey')}</Txt>
          <Button label={t('geminiKey')} kind="signal" icon="key.fill" onPress={() => onAsk('')} />
        </Block>
      ) : null}
      {(needsKey ? [] : SUGGESTIONS).map((sug, i) => (
        <Animated.View key={sug.key} entering={reduce ? undefined : FadeInDown.delay(150 + i * 80).duration(ease.enter)}>
          <Pressable accessibilityRole="button" onPress={() => onAsk(t(sug.key))}>
            <Block style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md }}>
              <Glass style={{ width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }}>
                <SymbolView name={sug.icon} size={17} tintColor={hero.electric} />
              </Glass>
              <Txt variant="bodyStrong" style={{ flex: 1 }}>
                {t(sug.key)}
              </Txt>
              <SymbolView name="arrow.up.right" size={13} tintColor={hero.electric} />
            </Block>
          </Pressable>
        </Animated.View>
      ))}
      {!noteSeen ? (
        <Block style={{ gap: space.md }}>
          <Txt variant="label" muted>
            {t('coachNote')}
          </Txt>
          <Button label={t('close')} onPress={() => actions.setSettings({ coachNoteSeen: true })} />
        </Block>
      ) : null}
    </View>
  );
}

function Dot({ index }: { index: number }) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const v = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    v.set(withDelay(index * 160, withRepeat(withTiming(1, { duration: 520, easing: Easing.inOut(Easing.quad) }), -1, true)));
  }, [index, reduce, v]);
  const style = useAnimatedStyle(() => ({ opacity: 0.3 + v.get() * 0.7, transform: [{ translateY: -4 * v.get() }] }));
  return <Animated.View style={[{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.signal }, style]} />;
}

/** Three dots that rise in turn while the coach is writing. */
function Typing({ label }: { label: string }) {
  return (
    <View accessibilityLabel={label} style={{ flexDirection: 'row', gap: 6, marginTop: space.md, height: 20, alignItems: 'center' }}>
      <Dot index={0} />
      <Dot index={1} />
      <Dot index={2} />
    </View>
  );
}
