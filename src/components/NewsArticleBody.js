import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors } from '../theme';
import { Card } from './ui';

/** Renders inline `**bold**` markdown spans cleanly in React Native text. */
export function RichText({ text, style, boldStyle }) {
  const str = String(text || '');
  const parts = str.split(/(\*\*[^*]+\*\*)/g);
  return (
    <Text style={style}>
      {parts.map((part, idx) => (
        part.startsWith('**') && part.endsWith('**') && part.length > 4 ? (
          <Text key={idx} style={boldStyle}>{part.slice(2, -2)}</Text>
        ) : (
          part
        )
      ))}
    </Text>
  );
}

/**
 * Renders the full news article breakdown strictly in the 6 webapp sections:
 * 1. Why in News
 * 2. Key Facts
 * 3. Detailed Insights
 * 4. Conclusion
 * 5. Exam Relevance
 * 6. Concepts
 */
export default function NewsArticleBody({ article }) {
  if (!article) return null;

  const hasAnySection = Boolean(
    article.whyInNews ||
    article.keyFacts?.length ||
    article.detailedInsights ||
    article.conclusion ||
    article.examRelevance ||
    article.keyConcepts?.length
  );

  return (
    <View style={s.wrap}>
      {article.whyInNews ? (
        <View style={s.sec}>
          <Text style={s.secTitle}>Why in News:</Text>
          <View style={s.warmBox}>
            <RichText text={article.whyInNews} style={s.warmText} boldStyle={s.bold} />
          </View>
        </View>
      ) : null}

      {article.keyFacts?.length ? (
        <View style={s.sec}>
          <Text style={s.secTitle}>Key Facts:</Text>
          <Card style={s.listCard}>
            {article.keyFacts.map((fact, i) => (
              <View
                key={i}
                style={[s.pointRow, i < article.keyFacts.length - 1 && s.pointDivider]}
              >
                <View style={s.pointDot} />
                <View style={{ flex: 1 }}>
                  <RichText text={fact} style={s.pointText} boldStyle={s.bold} />
                </View>
              </View>
            ))}
          </Card>
        </View>
      ) : null}

      {article.detailedInsights ? (
        <View style={s.sec}>
          <Text style={s.secTitle}>Detailed Insights:</Text>
          {article.detailedInsights.mode === 'sections' ? (
            <Card style={s.sectionsCard}>
              {article.detailedInsights.sections.map((sec, idx) => (
                <View key={sec.title || idx} style={idx > 0 && s.subSecDivider}>
                  <Text style={s.subHeading}>{`${idx + 1}. ${sec.title}:`}</Text>
                  {sec.text ? <RichText text={sec.text} style={s.pointText} boldStyle={s.bold} /> : null}
                  {sec.items?.length ? (
                    <View style={{ gap: 6, marginTop: 4 }}>
                      {sec.items.map((item, j) => (
                        <View key={j} style={s.subBulletRow}>
                          <View style={s.subDot} />
                          <View style={{ flex: 1 }}>
                            <RichText text={item} style={s.pointText} boldStyle={s.bold} />
                          </View>
                        </View>
                      ))}
                    </View>
                  ) : null}
                </View>
              ))}
            </Card>
          ) : article.detailedInsights.mode === 'list' ? (
            <Card style={s.listCard}>
              {article.detailedInsights.items.map((item, idx) => (
                <View
                  key={idx}
                  style={[s.pointRow, idx < article.detailedInsights.items.length - 1 && s.pointDivider]}
                >
                  <View style={s.pointDot} />
                  <View style={{ flex: 1 }}>
                    <RichText text={item} style={s.pointText} boldStyle={s.bold} />
                  </View>
                </View>
              ))}
            </Card>
          ) : (
            <View style={s.warmBox}>
              <RichText text={article.detailedInsights.text} style={s.warmText} boldStyle={s.bold} />
            </View>
          )}
        </View>
      ) : null}

      {article.conclusion ? (
        <View style={s.sec}>
          <Text style={s.secTitle}>Conclusion:</Text>
          <View style={s.warmBox}>
            <RichText text={article.conclusion} style={s.warmText} boldStyle={s.bold} />
          </View>
        </View>
      ) : null}

      {article.examRelevance ? (
        <View style={s.sec}>
          <Text style={s.secTitle}>Exam Relevance:</Text>
          <Card style={s.relevanceCard}>
            {article.examRelevance.prelims?.length ? (
              <Text style={s.pointText}>
                <Text style={s.bold}>Prelims: </Text>{article.examRelevance.prelims.join(', ')}
              </Text>
            ) : null}
            {article.examRelevance.mains?.length ? (
              <Text style={s.pointText}>
                <Text style={s.bold}>Mains: </Text>{article.examRelevance.mains.join(', ')}
              </Text>
            ) : null}
            {article.examRelevance.interlinkages?.length ? (
              <Text style={s.pointText}>
                <Text style={s.bold}>Interlinkages: </Text>{article.examRelevance.interlinkages.join(', ')}
              </Text>
            ) : null}
          </Card>
        </View>
      ) : null}

      {article.keyConcepts?.length ? (
        <View style={s.sec}>
          <Text style={s.secTitle}>Concepts:</Text>
          <Card style={s.listCard}>
            {article.keyConcepts.map((c, idx) => (
              <View
                key={idx}
                style={[s.pointRow, idx < article.keyConcepts.length - 1 && s.pointDivider]}
              >
                <View style={s.pointDot} />
                <Text style={s.pointText}>
                  {c.term ? <Text style={s.bold}>{`${c.term}: `}</Text> : null}
                  {c.definition}
                </Text>
              </View>
            ))}
          </Card>
        </View>
      ) : null}

      {!hasAnySection ? (
        <Text style={s.fallbackText}>
          {article.summary || 'Detailed analysis not available.'}
        </Text>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { gap: 14 },
  sec: {},
  secTitle: { fontSize: 14.5, fontWeight: '700', color: colors.ink, marginBottom: 7 },
  warmBox: {
    borderRadius: 14, backgroundColor: '#FFF8F3', borderWidth: 1, borderColor: '#FBE4D0', padding: 13,
  },
  warmText: { fontSize: 13.5, lineHeight: 21, color: '#5a4324', fontWeight: '500' },
  listCard: { paddingHorizontal: 14, paddingVertical: 4 },
  sectionsCard: { paddingHorizontal: 14, paddingVertical: 11, gap: 11 },
  relevanceCard: { paddingHorizontal: 14, paddingVertical: 11, gap: 6 },
  pointRow: { flexDirection: 'row', gap: 10, paddingVertical: 10 },
  pointDivider: { borderBottomWidth: 1, borderBottomColor: colors.cream },
  subSecDivider: { borderTopWidth: 1, borderTopColor: colors.cream, paddingTop: 11 },
  pointDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.accent, marginTop: 7 },
  pointText: { flex: 1, fontSize: 13.5, lineHeight: 20, color: colors.body },
  subHeading: { fontSize: 13.5, fontWeight: '700', color: colors.ink, marginBottom: 4 },
  subBulletRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  subDot: { width: 5, height: 5, borderRadius: 2.5, backgroundColor: colors.muted, marginTop: 8 },
  bold: { fontWeight: '700', color: colors.ink },
  fallbackText: { fontSize: 13.5, lineHeight: 21, color: colors.body },
});
