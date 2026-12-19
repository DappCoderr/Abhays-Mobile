import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { colors, diffTone } from '../theme';
import { Card, Tag } from './ui';
import Icon from './Icon';

const LETTERS = ['A', 'B', 'C', 'D'];

/**
 * One MCQ with its options, used by the PYQ list, the error-notes vault and
 * the test report. `selected` of null means unanswered.
 */
export default function QuestionCard({
  num, q, year, diff, subject, options, correct,
  selected, onSelect, explain, onSimilar, locked, style, accentLeft,
}) {
  const answered = selected !== undefined && selected !== null;
  const isCorrect = answered && selected === correct;
  const tone = diffTone(diff);

  const optionStyle = (j) => {
    if (!answered) return { borderColor: colors.border, backgroundColor: colors.white };
    if (j === correct) return { borderColor: colors.green, backgroundColor: colors.greenBg2 };
    if (j === selected) return { borderColor: colors.red, backgroundColor: colors.redBg };
    return { borderColor: colors.track, backgroundColor: colors.white, opacity: 0.5 };
  };
  const letterStyle = (j) => {
    if (!answered) return { backgroundColor: colors.cream, color: colors.grey };
    if (j === correct) return { backgroundColor: colors.green, color: '#fff' };
    if (j === selected) return { backgroundColor: colors.red, color: '#fff' };
    return { backgroundColor: colors.cream, color: colors.faint };
  };

  return (
    <Card style={[{ padding: 16 }, accentLeft && { borderLeftWidth: 4, borderLeftColor: accentLeft }, style]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
        {num ? <View style={s.num}><Text style={s.numText}>{num}</Text></View> : null}
        {year ? <Tag label={year} bg="#EEF0F4" fg={colors.body} /> : null}
        {diff ? <Tag label={diff} bg={tone.bg} fg={tone.fg} /> : null}
        {subject ? (
          <View style={{ marginLeft: 'auto' }}>
            <Tag label={subject} bg={colors.cream} fg={colors.muted} textStyle={{ fontWeight: '600', fontSize: 11 }} />
          </View>
        ) : null}
      </View>

      <Text style={s.q}>{q}</Text>

      <View style={{ gap: 9, marginTop: 14 }}>
        {(Array.isArray(options) ? options : []).map((t, j) => (
          <Pressable
            key={j}
            disabled={answered || !onSelect}
            onPress={() => onSelect && onSelect(j)}
            style={[s.option, optionStyle(j)]}
          >
            <View style={[s.letter, { backgroundColor: letterStyle(j).backgroundColor }]}>
              <Text style={[s.letterText, { color: letterStyle(j).color }]}>{LETTERS[j] || String.fromCharCode(65 + j)}</Text>
            </View>
            <Text style={s.optionText}>{t}</Text>
            {answered && j === correct ? <Icon name="check" size={18} color={colors.green} strokeWidth={3} /> : null}
            {answered && j === selected && j !== correct ? <Icon name="close" size={18} color={colors.red} strokeWidth={3} /> : null}
          </Pressable>
        ))}
      </View>

      {answered ? (
        <View style={{ marginTop: 14 }}>
          <View style={s.explainBox}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
              <Icon name={isCorrect ? 'checkCircle' : 'xCircle'} size={18} color={isCorrect ? colors.green : colors.red} />
              <Text style={[s.verdict, { color: isCorrect ? colors.green : colors.red }]}>
                {isCorrect ? 'Correct!' : 'Incorrect · saved to Error Notes'}
              </Text>
            </View>
            {explain ? (
              <>
                <Text style={s.explainLabel}>EXPLANATION</Text>
                <Text style={s.explainText}>{explain}</Text>
              </>
            ) : null}
          </View>
          {onSimilar ? (
            <Pressable onPress={onSimilar} style={s.similarBtn}>
              <Icon name="scan" size={16} color={colors.accent} />
              <Text style={s.similarText}>Practice 5 similar</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </Card>
  );
}

const s = StyleSheet.create({
  num: {
    width: 24, height: 24, borderRadius: 8, backgroundColor: colors.cream,
    alignItems: 'center', justifyContent: 'center',
  },
  numText: { fontSize: 12, fontWeight: '700', color: colors.muted },
  q: { fontSize: 15.5, fontWeight: '500', lineHeight: 22, marginTop: 12, color: colors.ink },
  option: {
    flexDirection: 'row', alignItems: 'center', gap: 11, padding: 12,
    borderRadius: 14, borderWidth: 2,
  },
  letter: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  letterText: { fontWeight: '700', fontSize: 13 },
  optionText: { flex: 1, fontSize: 14, fontWeight: '500', lineHeight: 18, color: colors.ink },
  explainBox: { borderRadius: 16, backgroundColor: '#F8F6F3', borderWidth: 1, borderColor: colors.line, padding: 14 },
  verdict: { fontSize: 14.5, fontWeight: '700' },
  explainLabel: { fontSize: 11, fontWeight: '700', color: colors.muted, letterSpacing: 0.6, marginTop: 12 },
  explainText: { fontSize: 13.5, lineHeight: 21, color: colors.body, marginTop: 5 },
  similarBtn: {
    marginTop: 11, height: 44, borderRadius: 24, borderWidth: 2, borderColor: colors.accent,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7,
  },
  similarText: { color: colors.accent, fontSize: 13.5, fontWeight: '600' },
});
