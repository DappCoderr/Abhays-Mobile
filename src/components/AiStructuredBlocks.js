import React, { useMemo, useState } from 'react';
import { View, Text, Pressable, StyleSheet, Platform, ScrollView } from 'react-native';
import { colors } from '../theme';
import { normalizeMCQPayload } from '../utils/mcqNormalizer';
import { cleanLeakedSections, extractLeakedJsonAsMarkdown } from '../utils/StructuredStreamEngine';

/** Renders inline Markdown (`**bold**`, `*italic*`, `` `code` ``) inside a `<Text>` node. */
function renderInlineMarkdown(text, baseStyle) {
  const input = String(text || '');
  const tokens = [];
  const pattern = /(\*\*[^*]+\*\*|__[^_]+__|`[^`]+`|\*[^*]+\*)/g;
  let lastIdx = 0;
  let match;
  let key = 0;

  while ((match = pattern.exec(input)) !== null) {
    if (match.index > lastIdx) {
      tokens.push(input.slice(lastIdx, match.index));
    }
    const raw = match[0];
    if (raw.startsWith('**') || raw.startsWith('__')) {
      tokens.push(<Text key={`b_${key++}`} style={s.bold}>{raw.slice(2, -2)}</Text>);
    } else if (raw.startsWith('`')) {
      tokens.push(<Text key={`c_${key++}`} style={s.inlineCode}>{raw.slice(1, -1)}</Text>);
    } else if (raw.startsWith('*')) {
      tokens.push(<Text key={`i_${key++}`} style={s.italic}>{raw.slice(1, -1)}</Text>);
    }
    lastIdx = pattern.lastIndex;
  }
  if (lastIdx < input.length) {
    tokens.push(input.slice(lastIdx));
  }

  return <Text style={baseStyle}>{tokens.length ? tokens : input}</Text>;
}

/** Lightweight, zero-dependency React Native Markdown renderer for chatbot prose. */
export function SimpleMarkdown({ content, textStyle }) {
  const blocks = useMemo(() => {
    const raw = String(content || '').replace(/\r\n/g, '\n').trim();
    if (!raw) return [];
    const lines = raw.split('\n');
    const out = [];
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();

      if (!trimmed) {
        i += 1;
        continue;
      }

      if (trimmed.startsWith('```')) {
        const codeLines = [];
        i += 1;
        while (i < lines.length && !lines[i].trim().startsWith('```')) {
          codeLines.push(lines[i]);
          i += 1;
        }
        i += 1;
        out.push({ type: 'code', text: codeLines.join('\n') });
        continue;
      }

      if (/^([-*_]){3,}$/.test(trimmed)) {
        out.push({ type: 'hr' });
        i += 1;
        continue;
      }

      const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
      if (headingMatch) {
        out.push({ type: 'heading', level: headingMatch[1].length, text: headingMatch[2] });
        i += 1;
        continue;
      }

      if (trimmed.startsWith('|') && trimmed.includes('|', 1)) {
        const rows = [];
        while (i < lines.length && lines[i].trim().startsWith('|')) {
          const rowLine = lines[i].trim();
          if (!/^\|[\s:|-]+\|$/.test(rowLine)) {
            rows.push(rowLine.replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim()));
          }
          i += 1;
        }
        if (rows.length) out.push({ type: 'table', rows });
        continue;
      }

      if (trimmed.startsWith('>')) {
        out.push({ type: 'quote', text: trimmed.replace(/^>\s?/, '') });
        i += 1;
        continue;
      }

      const bulletMatch = trimmed.match(/^[-*•]\s+(.+)$/);
      if (bulletMatch) {
        out.push({ type: 'bullet', marker: '•', text: bulletMatch[1] });
        i += 1;
        continue;
      }

      const numMatch = trimmed.match(/^(\d+[.)])\s+(.+)$/);
      if (numMatch) {
        out.push({ type: 'bullet', marker: numMatch[1], text: numMatch[2] });
        i += 1;
        continue;
      }

      const paraLines = [trimmed];
      i += 1;
      while (
        i < lines.length &&
        lines[i].trim() &&
        !/^(#{1,4}\s|[-*•]\s|\d+[.)]\s|>\s|```|\||([-*_]){3,}$)/.test(lines[i].trim())
      ) {
        paraLines.push(lines[i].trim());
        i += 1;
      }
      out.push({ type: 'para', text: paraLines.join(' ') });
    }

    return out;
  }, [content]);

  if (!blocks.length) return null;

  return (
    <View style={{ gap: 6 }}>
      {blocks.map((blk, idx) => {
        if (blk.type === 'hr') return <View key={idx} style={s.hr} />;
        if (blk.type === 'code') {
          return (
            <ScrollView key={idx} horizontal showsHorizontalScrollIndicator={false} style={s.codeBox}>
              <Text style={s.codeText}>{blk.text}</Text>
            </ScrollView>
          );
        }
        if (blk.type === 'heading') {
          return (
            <View key={idx} style={{ marginTop: idx > 0 ? 4 : 0 }}>
              {renderInlineMarkdown(blk.text, [s.heading, blk.level === 1 && s.h1, textStyle])}
            </View>
          );
        }
        if (blk.type === 'quote') {
          return (
            <View key={idx} style={s.quoteBox}>
              {renderInlineMarkdown(blk.text, [s.quoteText, textStyle])}
            </View>
          );
        }
        if (blk.type === 'bullet') {
          return (
            <View key={idx} style={s.bulletRow}>
              <Text style={s.bulletMarker}>{blk.marker}</Text>
              <View style={{ flex: 1 }}>{renderInlineMarkdown(blk.text, [s.body, textStyle])}</View>
            </View>
          );
        }
        if (blk.type === 'table') {
          const colCount = Math.max(...blk.rows.map((r) => r.length), 1);
          const minTableW = Math.max(colCount * 108, 260);
          return (
            <ScrollView key={idx} horizontal showsHorizontalScrollIndicator style={s.tableBox}>
              <View style={{ minWidth: minTableW }}>
                {blk.rows.map((row, rIdx) => (
                  <View key={rIdx} style={[s.tableRow, rIdx === 0 && s.tableHeaderRow]}>
                    {row.map((cell, cIdx) => (
                      <View key={cIdx} style={s.tableCell}>
                        {renderInlineMarkdown(cell, [s.tableCellText, rIdx === 0 && s.bold])}
                      </View>
                    ))}
                  </View>
                ))}
              </View>
            </ScrollView>
          );
        }
        return <View key={idx}>{renderInlineMarkdown(blk.text, [s.body, textStyle])}</View>;
      })}
    </View>
  );
}

/** Native Comparison Card matching web `ComparisonCard.jsx`. */
export function ComparisonCard({ data, block, isBuffering }) {
  const renderData = data || block?.data;
  if (!renderData) return null;

  const validAspects = Array.isArray(renderData.aspects)
    ? renderData.aspects.filter((a) => a && typeof a === 'object')
    : [];

  if (!isBuffering && !renderData.title && validAspects.length === 0) return null;

  let entity1Name = renderData.entity1Name || 'Entity 1';
  let entity2Name = renderData.entity2Name || 'Entity 2';
  if (renderData.title && (!renderData.entity1Name || !renderData.entity2Name)) {
    const vsMatch = String(renderData.title).match(/(.*?)\s+vs\.?\s+(.*)/i);
    if (vsMatch && vsMatch.length >= 3) {
      entity1Name = vsMatch[1].trim();
      entity2Name = vsMatch[2].trim();
    }
  }

  return (
    <View style={s.compCard}>
      <Text style={s.compKicker}>COMPARISON</Text>
      <Text style={s.compTitle}>{renderData.title || (isBuffering ? 'Structuring comparison…' : 'Comparison')}</Text>

      {renderData.introduction ? (
        <View style={{ marginTop: 6 }}>
          <SimpleMarkdown content={renderData.introduction} />
        </View>
      ) : null}

      {renderData.summary ? <Text style={s.compSummary}>{renderData.summary}</Text> : null}

      {validAspects.length > 0 ? (
        <View style={s.compMatrix}>
          <View style={s.compLegend}>
            <Text style={[s.compLegendCol, { color: colors.accentDark }]}>{entity1Name}</Text>
            <Text style={[s.compLegendCol, { color: colors.blue }]}>{entity2Name}</Text>
          </View>
          {validAspects.map((aspect, idx) => {
            const label = aspect.label || aspect.aspect || '—';
            const left = aspect.left || aspect.entity_1 || '—';
            const right = aspect.right || aspect.entity_2 || '—';
            return (
              <View key={`${label}_${idx}`} style={s.compAspectBox}>
                <Text style={s.compAspectLabel}>{label}</Text>
                <View style={s.compCols}>
                  <View style={s.compCol}>
                    <Text style={s.compColLabel}>{entity1Name}</Text>
                    <Text style={s.compColVal}>{left}</Text>
                  </View>
                  <View style={[s.compCol, { borderLeftWidth: 1, borderLeftColor: colors.line, paddingLeft: 10 }]}>
                    <Text style={s.compColLabel}>{entity2Name}</Text>
                    <Text style={s.compColVal}>{right}</Text>
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      ) : isBuffering ? (
        <Text style={s.bufferingText}>Building comparison matrix…</Text>
      ) : null}

      {renderData.analysis ? (
        <View style={s.compNoteBox}>
          <Text style={s.compNoteTitle}>Analysis</Text>
          <SimpleMarkdown content={renderData.analysis} />
        </View>
      ) : null}

      {renderData.examRelevance ? (
        <View style={s.compNoteBox}>
          <Text style={s.compNoteTitle}>Exam Relevance</Text>
          <SimpleMarkdown content={renderData.examRelevance} />
        </View>
      ) : null}

      {renderData.keyTakeaway ? (
        <View style={s.takeawayBox}>
          <Text style={s.takeawayTitle}>Key Takeaway</Text>
          <Text style={s.takeawayBody}>{renderData.keyTakeaway}</Text>
        </View>
      ) : null}
    </View>
  );
}

function formatMcqQuestionText(text) {
  return String(text || '')
    .replace(/([^\n])\s+(?=\d+\.\s|\(\d+\)\s)/g, '$1\n\n')
    .replace(/([^\n])\s+(?=Which of the|Choose the|Select the)/gi, '$1\n\n');
}

/** Native Interactive MCQ Card matching web `MCQCard.jsx` + `QuestionBlock.jsx`. */
export const MCQCard = React.memo(function MCQCard({ data, block, isBuffering, onRegenerate }) {
  const [selections, setSelections] = useState({});
  const [isSubmitted, setIsSubmitted] = useState(false);

  const renderData = data || block?.data;
  const questions = renderData?.questions || [];
  const dataKey = useMemo(
    () => (Array.isArray(questions) ? questions.map((q) => q?.id || q?.question || '').join('|') : ''),
    [questions]
  );

  React.useEffect(() => {
    setSelections({});
    setIsSubmitted(false);
  }, [dataKey]);

  const validQuestions = useMemo(() => {
    if (!Array.isArray(questions)) return [];
    return questions.filter((q) => {
      if (!q || typeof q !== 'object') return false;
      if (!q.question || !Array.isArray(q.options) || q.options.length < 2) return false;
      if (!q.correctOptionId && !isBuffering) return false;
      return true;
    });
  }, [questions, isBuffering]);

  if (validQuestions.length === 0 && !isBuffering) {
    return (
      <View style={s.mcqFallback}>
        <Text style={s.bufferingText}>Unable to generate practice questions right now.</Text>
        {onRegenerate ? (
          <Pressable onPress={onRegenerate} style={s.regenBtn}>
            <Text style={s.regenBtnText}>Regenerate MCQs</Text>
          </Pressable>
        ) : null}
      </View>
    );
  }

  const attemptedCount = Object.keys(selections).length;
  let correctCount = 0;
  let incorrectCount = 0;
  let totalScore = 0;
  if (isSubmitted) {
    validQuestions.forEach((q) => {
      const sel = selections[q.id];
      if (!sel) return;
      if (String(sel) === String(q.correctOptionId)) {
        correctCount += 1;
        totalScore += 2;
      } else {
        incorrectCount += 1;
        totalScore -= 0.66;
      }
    });
  }

  return (
    <View style={s.mcqCard}>
      <Text style={s.mcqHeader}>{renderData?.topic || 'Practice MCQs'}</Text>
      {validQuestions.map((q, qIdx) => {
        const selectedId = selections[q.id];
        return (
          <View key={q.id || `q_${qIdx}`} style={s.mcqQuestion}>
            <Text style={s.mcqNum}>{`Question ${qIdx + 1}`}</Text>
            <Text style={s.mcqText}>{formatMcqQuestionText(q.question)}</Text>
            <View style={{ gap: 8, marginTop: 10 }}>
              {q.options.map((opt, oIdx) => {
                const isSelected = String(selectedId || '') === String(opt.id);
                const isCorrectOpt = String(opt.id) === String(q.correctOptionId);
                const showCorrect = isSubmitted && isCorrectOpt;
                const showWrong = isSubmitted && isSelected && !isCorrectOpt;

                const borderColor = showCorrect
                  ? colors.green
                  : showWrong
                    ? colors.red
                    : isSelected
                      ? colors.accent
                      : colors.borderSoft;
                const backgroundColor = showCorrect
                  ? '#EBFBEE'
                  : showWrong
                    ? '#FFF5F5'
                    : isSelected
                      ? colors.accentSoft
                      : colors.white;

                return (
                  <Pressable
                    key={opt.id || oIdx}
                    disabled={isSubmitted}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected, disabled: isSubmitted }}
                    onPress={() => setSelections((prev) => ({ ...prev, [q.id]: opt.id }))}
                    style={[s.mcqOpt, { borderColor, backgroundColor }]}
                  >
                    <View style={[s.mcqBadge, isSelected && { backgroundColor: colors.accent }, showCorrect && { backgroundColor: colors.green }, showWrong && { backgroundColor: colors.red }]}>
                      <Text style={[s.mcqBadgeText, (isSelected || showCorrect || showWrong) && { color: '#fff' }]}>{opt.id}</Text>
                    </View>
                    <Text style={s.mcqOptText}>{opt.text}</Text>
                  </Pressable>
                );
              })}
            </View>
            {isSubmitted && q.explanation ? (
              <View style={s.explainBox}>
                <Text style={s.explainTitle}>Explanation</Text>
                <Text style={s.explainBody}>{q.explanation}</Text>
              </View>
            ) : null}
          </View>
        );
      })}

      {isSubmitted ? (
        <View style={s.scoreBox}>
          <Text style={s.scoreText}>{`Score: ${totalScore.toFixed(2)} / ${validQuestions.length * 2}`}</Text>
          <Text style={s.scoreSub}>{`Correct: ${correctCount} · Incorrect: ${incorrectCount} · Attempted: ${attemptedCount}/${validQuestions.length}`}</Text>
        </View>
      ) : null}

      {!isBuffering && !isSubmitted && validQuestions.length > 0 ? (
        <Pressable
          disabled={attemptedCount === 0}
          onPress={() => setIsSubmitted(true)}
          style={[s.submitMcqBtn, attemptedCount === 0 && { opacity: 0.45 }]}
        >
          <Text style={s.submitMcqText}>Submit Test</Text>
        </Pressable>
      ) : null}

      {isBuffering ? <Text style={s.bufferingText}>Preparing practice questions…</Text> : null}
    </View>
  );
});

const BLOCK_COMPONENTS = {
  'comparison:v1': ComparisonCard,
  comparison: ComparisonCard,
  'structured_comparison:v1': ComparisonCard,
  structured_comparison: ComparisonCard,
  'mcq:v1': MCQCard,
  mcq: MCQCard,
};

function getBlockComponent(type) {
  if (!type) return null;
  if (BLOCK_COMPONENTS[type]) return BLOCK_COMPONENTS[type];
  return BLOCK_COMPONENTS[String(type).split(':')[0]] || null;
}

/** Splits Markdown prose on `__STRUCTURED_BLOCK_N__` placeholders and swaps in native blocks. */
export const StructuredResponseRenderer = React.memo(function StructuredResponseRenderer({ rawText, parsedBlocks, isBuffering, isError, onRegenerate }) {
  const cleanedText = useMemo(() => cleanLeakedSections(rawText || ''), [rawText]);
  const textStyle = isError ? { color: colors.red } : null;

  if (!parsedBlocks || parsedBlocks.length === 0) {
    const { isLeakedJson, fallbackMarkdown } = extractLeakedJsonAsMarkdown(cleanedText);
    return (
      <View style={{ gap: 8 }}>
        <SimpleMarkdown content={isLeakedJson ? fallbackMarkdown : cleanedText} textStyle={textStyle} />
        {isBuffering ? <Text style={s.bufferingText}>Generating structured analysis…</Text> : null}
      </View>
    );
  }

  const parts = cleanedText.split(/__STRUCTURED_BLOCK_(\d+)__/);
  return (
    <View style={{ gap: 10 }}>
      {parts.map((part, index) => {
        if (index % 2 === 1) {
          const blockIndex = parseInt(part, 10);
          const blockData = parsedBlocks[blockIndex];
          if (!blockData) return null;

          const Component = getBlockComponent(blockData.type);
          const isBlockBuffering = Boolean(isBuffering && blockIndex === parsedBlocks.length - 1);

          if (!Component) {
            const fallbackContent = blockData.data?.content || blockData.content || '';
            if (!fallbackContent) return null;
            const { isLeakedJson, fallbackMarkdown } = extractLeakedJsonAsMarkdown(fallbackContent);
            return (
              <SimpleMarkdown
                key={`blk_fallback_${blockIndex}`}
                content={isLeakedJson ? fallbackMarkdown : cleanLeakedSections(fallbackContent)}
                textStyle={textStyle}
              />
            );
          }

          const rawPayload = blockData.data || blockData;
          const normalizedData = String(blockData.type).startsWith('mcq')
            ? normalizeMCQPayload(rawPayload)
            : rawPayload;

          return (
            <Component
              key={`blk_${blockIndex}`}
              data={normalizedData}
              block={blockData}
              isBuffering={isBlockBuffering}
              onRegenerate={onRegenerate}
            />
          );
        }

        return part.trim() ? (
          <SimpleMarkdown key={`txt_${index}`} content={part} textStyle={textStyle} />
        ) : null;
      })}
      {isBuffering ? <Text style={s.bufferingText}>Generating structured analysis…</Text> : null}
    </View>
  );
});

const s = StyleSheet.create({
  body: { fontSize: 14, lineHeight: 22, color: colors.body },
  bold: { fontWeight: '700', color: colors.ink },
  italic: { fontStyle: 'italic' },
  inlineCode: { fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace' }), backgroundColor: colors.cream, paddingHorizontal: 4, borderRadius: 4, fontSize: 13 },
  heading: { fontSize: 15.5, fontWeight: '700', color: colors.ink, lineHeight: 22 },
  h1: { fontSize: 17 },
  hr: { height: 1, backgroundColor: colors.line, marginVertical: 4 },
  codeBox: { backgroundColor: colors.canvas, padding: 10, borderRadius: 10, borderWidth: 1, borderColor: colors.line },
  codeText: { fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace' }), fontSize: 12.5, color: colors.ink },
  quoteBox: { borderLeftWidth: 3, borderLeftColor: colors.accent, paddingLeft: 10, paddingVertical: 2 },
  quoteText: { fontSize: 13.5, color: colors.muted, fontStyle: 'italic', lineHeight: 20 },
  bulletRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 7 },
  bulletMarker: { fontSize: 14, fontWeight: '700', color: colors.accentDark, lineHeight: 22 },
  tableBox: { borderWidth: 1, borderColor: colors.line, borderRadius: 10, overflow: 'hidden', marginVertical: 2 },
  tableRow: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: colors.line },
  tableHeaderRow: { borderTopWidth: 0, backgroundColor: colors.surface },
  tableCell: { flex: 1, minWidth: 96, padding: 8 },
  tableCellText: { fontSize: 12, lineHeight: 17, color: colors.body },

  bufferingText: { fontSize: 12.5, color: colors.muted, fontStyle: 'italic' },

  compCard: { backgroundColor: '#FAF8F5', borderRadius: 14, borderWidth: 1, borderColor: colors.borderSoft, padding: 12, gap: 6 },
  compKicker: { fontSize: 10.5, fontWeight: '700', letterSpacing: 0.7, color: colors.accentDark },
  compTitle: { fontSize: 15.5, fontWeight: '700', color: colors.ink },
  compSummary: { fontSize: 13, color: colors.muted, lineHeight: 19 },
  compMatrix: { marginTop: 6, gap: 8 },
  compLegend: { flexDirection: 'row', gap: 10, paddingHorizontal: 8 },
  compLegendCol: { flex: 1, fontSize: 11.5, fontWeight: '700' },
  compAspectBox: { backgroundColor: colors.white, borderRadius: 10, borderWidth: 1, borderColor: colors.line, padding: 10, gap: 6 },
  compAspectLabel: { fontSize: 12.5, fontWeight: '700', color: colors.ink },
  compCols: { flexDirection: 'row', gap: 10 },
  compCol: { flex: 1, gap: 2 },
  compColLabel: { fontSize: 10.5, fontWeight: '700', color: colors.muted },
  compColVal: { fontSize: 12.5, lineHeight: 18, color: colors.body },
  compNoteBox: { backgroundColor: colors.white, borderRadius: 10, padding: 10, borderWidth: 1, borderColor: colors.line, marginTop: 4 },
  compNoteTitle: { fontSize: 12.5, fontWeight: '700', color: colors.ink, marginBottom: 4 },
  takeawayBox: { backgroundColor: '#FFF4EB', borderRadius: 10, borderWidth: 1, borderColor: '#FFD8BA', padding: 10, marginTop: 4 },
  takeawayTitle: { fontSize: 12, fontWeight: '700', color: colors.accentDark, marginBottom: 2 },
  takeawayBody: { fontSize: 13, color: colors.ink, lineHeight: 19 },

  mcqCard: { backgroundColor: '#FAF8F5', borderRadius: 14, borderWidth: 1, borderColor: colors.borderSoft, padding: 12, gap: 12 },
  mcqHeader: { fontSize: 13, fontWeight: '700', color: colors.accentDark, textTransform: 'uppercase', letterSpacing: 0.4 },
  mcqQuestion: { backgroundColor: colors.white, borderRadius: 12, borderWidth: 1, borderColor: colors.line, padding: 12 },
  mcqNum: { fontSize: 11.5, fontWeight: '700', color: colors.accentDark, marginBottom: 4 },
  mcqText: { fontSize: 14, lineHeight: 21, fontWeight: '600', color: colors.ink },
  mcqOpt: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 10, borderWidth: 1.5 },
  mcqBadge: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#F3EFEA', alignItems: 'center', justifyContent: 'center' },
  mcqBadgeText: { fontSize: 12, fontWeight: '700', color: colors.muted },
  mcqOptText: { flex: 1, fontSize: 13.5, lineHeight: 19, color: colors.body },
  explainBox: { marginTop: 10, padding: 10, borderRadius: 10, backgroundColor: '#F5F7FA', borderLeftWidth: 3, borderLeftColor: colors.blue },
  explainTitle: { fontSize: 11.5, fontWeight: '700', color: colors.blue, marginBottom: 2 },
  explainBody: { fontSize: 12.5, lineHeight: 18, color: colors.body },
  scoreBox: { backgroundColor: colors.white, borderRadius: 10, padding: 10, borderWidth: 1, borderColor: colors.line, gap: 2 },
  scoreText: { fontSize: 14.5, fontWeight: '700', color: colors.ink },
  scoreSub: { fontSize: 12, color: colors.muted, fontWeight: '600' },
  submitMcqBtn: { backgroundColor: colors.accent, borderRadius: 12, paddingVertical: 11, alignItems: 'center' },
  submitMcqText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  mcqFallback: { padding: 12, borderRadius: 12, backgroundColor: '#FAF8F5', borderWidth: 1, borderColor: colors.borderSoft, alignItems: 'center', gap: 8 },
  regenBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: colors.accent },
  regenBtnText: { fontSize: 13, fontWeight: '600', color: colors.accentDark },
});
