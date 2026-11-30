import { useState } from 'react';
import { Modal, Text, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { patientText } from '../../../../packages/translations/patient';
import { answerText, answerTimestamp, groupedLog } from '../../../../packages/clinical/session';
import names from '../../../../packages/translations/data/groups.v1.json';
import { LogEntry } from '../components/log-entry';
import { logGroupLabel } from '../../../../packages/clinical/log-labels';
import { useApp } from '../state/app-state';
import { Button, Notice, Page, Stack, IconButton } from '../components/ui';
import { ConfirmAction } from '../components/confirm-action';
export default function Log() {
  const { session, t, settings, removeAnswer, endSession, undo, canUndo, colors } = useApp();
  const [active, setActive] = useState<string>();
  const [section, setSection] = useState('ABCDE');
  const [pending, setPending] = useState<string>();
  if (!session) return <Redirect href="/" />;
  const groups: Record<string, string> = names[settings.uiLocale];
  const mapped = groupedLog(session, settings.uiLocale);
  function controls(id: string) {
    return (
      <Stack row>
        <Button
          label={t.edit}
          onPress={() => {
            setActive(undefined);
            router.push({
              pathname: '/patient',
              params: { id: session!.events.find((e) => e.id === id)!.itemId, edit: id },
            });
          }}
        />
        <Button
          label={t.delete}
          onPress={() => {
            setActive(undefined);
            setPending(id);
          }}
        />
      </Stack>
    );
  }
  return (
    <Page
      title={t.log}
      actions={
        <IconButton
          label={t.export}
          icon="qr-code-outline"
          onPress={() => router.push('/transfer')}
        />
      }
    >
      <Stack row style={{ flexWrap: 'wrap' }}>
        {['ABCDE', 'SAMPLER', 'OPQRST', 'OTHER', 'all'].map((s) => (
          <Button
            key={s}
            compact
            label={s === 'OTHER' ? t.other : s === 'all' ? t.all : s}
            selected={section === s}
            onPress={() => setSection(s)}
          />
        ))}
      </Stack>
      {canUndo && <Button label={t.undo} onPress={undo} />}
      {pending && (
        <ConfirmAction
          message={pending === 'end' ? t.endWarning : t.deleteWarning}
          onCancel={() => setPending(undefined)}
          onConfirm={() => {
            if (pending === 'end') {
              endSession();
              router.replace('/');
            } else removeAnswer(pending);
            setPending(undefined);
          }}
        />
      )}
      {(section === 'all'
        ? !session.events.length
        : !mapped.some(
            (group) => group.target.startsWith(section + '.') && group.events.length > 0,
          )) && <Notice text={t.empty} />}
      {section === 'all'
        ? [...session.events]
            .sort((a, b) => answerTimestamp(a).localeCompare(answerTimestamp(b)))
            .map((e) => (
              <LogEntry
                key={e.id}
                locale={settings.uiLocale}
                question={patientText(e.itemId, e.itemVersion, settings.uiLocale)}
                answer={answerText(e, settings.uiLocale)}
                timestamp={answerTimestamp(e)}
                onPress={() => setActive(e.id)}
              />
            ))
        : Object.keys(groups)
            .filter(
              (target) =>
                target.startsWith(section + '.') &&
                mapped.some((group) => group.target === target && group.events.length > 0),
            )
            .map((target) => (
              <Stack key={target}>
                <Text
                  accessibilityRole="header"
                  style={{
                    fontSize: 20,
                    lineHeight: 28,
                    fontWeight: '600',
                    color: colors.text,
                    writingDirection: target.startsWith('OTHER.') ? undefined : 'ltr',
                  }}
                >
                  {logGroupLabel(target, settings.uiLocale)}
                </Text>
                {(mapped.find((g) => g.target === target)?.events ?? []).map((e) => (
                  <LogEntry
                    key={e.id}
                    locale={settings.uiLocale}
                    question={e.question}
                    answer={e.answer}
                    timestamp={e.timestamp}
                    onPress={() => setActive(e.id)}
                  />
                ))}
              </Stack>
            ))}
      <Modal
        visible={!!active}
        transparent
        animationType="fade"
        onRequestClose={() => setActive(undefined)}
      >
        <View style={{ flex: 1, justifyContent: 'center', padding: 24, backgroundColor: '#0008' }}>
          <View
            style={{ padding: 24, gap: 16, backgroundColor: colors.background, borderRadius: 16 }}
          >
            {active && controls(active)}
            <Button label={t.close} onPress={() => setActive(undefined)} />
          </View>
        </View>
      </Modal>
      <Button label={t.end} onPress={() => setPending('end')} />
    </Page>
  );
}
