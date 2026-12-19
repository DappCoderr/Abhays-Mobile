/**
 * Normalizes LLM MCQ payloads (array or keyed map options, alternative answer keys)
 * into a canonical structure consumed by `<MCQCard />`.
 */
export function normalizeMCQPayload(data) {
  if (!data || typeof data !== 'object') return null;

  const rawQuestions = Array.isArray(data.questions) ? data.questions : [];
  return {
    topic: data.topic || 'Practice Test',
    questions: rawQuestions.slice(0, 5).map((q, index) => {
      const optionsArray = Array.isArray(q?.options)
        ? q.options.map((opt, optIdx) => (
          opt && typeof opt === 'object'
            ? { id: opt.id ?? String.fromCharCode(65 + optIdx), text: String(opt.text ?? opt.label ?? '') }
            : { id: String.fromCharCode(65 + optIdx), text: String(opt ?? '') }
        ))
        : Object.entries(q?.options || {}).map(([id, text]) => ({
            id,
            text: typeof text === 'string' ? text : JSON.stringify(text),
          }));

      const rawCorrect = q?.correctOptionId ?? q?.correct ?? q?.correctAnswer ?? '';
      let correctOptionId = String(rawCorrect).trim();
      if (/^[0-3]$/.test(correctOptionId) && optionsArray[Number(correctOptionId)]) {
        correctOptionId = String(optionsArray[Number(correctOptionId)].id);
      }

      return {
        id: q?.id || `q_${index}`,
        question: q?.question || '',
        options: optionsArray,
        correctOptionId,
        explanation: q?.explanation || 'No explanation provided.',
      };
    }),
  };
}
