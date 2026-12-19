export const ENGINE_STATES = {
  SEARCHING: 'SEARCHING',
  IN_MAIN_BLOCK: 'IN_MAIN_BLOCK',
  IN_AUX_BLOCK: 'IN_AUX_BLOCK',
};

const nowMs = () => (typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now());

/**
 * Strips leaked trailing sections and legacy suggestion markers from chatbot prose.
 */
export function cleanLeakedSections(text) {
  if (typeof text !== 'string') return '';

  let cleaned = text;
  cleaned = cleaned.replace(/SUGGESTIONS\{[\s\S]*?\}END/g, '');
  cleaned = cleaned.replace(/__SUGGESTIONS__[\s\S]*?__END__/g, '');
  cleaned = cleaned.replace(/(?:###?\s*)?(?:\*\*|__)?\s*(?:📌\s*)?(?:\*\*|__)?\s*MCQ\s*Keywords?:(?:[^a-z0-9]*?)[\s\S]*?$/i, '');
  cleaned = cleaned.replace(/(?:###?\s*)?(?:\*\*|__)?\s*(?:💬?\s*)?(?:\*\*|__)?\s*Explore\s*Further(?:[^a-z0-9]*?)[\s\S]*?$/i, '');
  cleaned = cleaned.replace(/(?:\n\s*---\s*)+\n*$/, '');
  return cleaned.trim();
}

/**
 * Converts accidentally leaked raw JSON into readable Markdown prose.
 */
export function extractLeakedJsonAsMarkdown(text) {
  if (!text || typeof text !== 'string') return { isLeakedJson: false, fallbackMarkdown: '' };

  let unescaped = text.trim();
  if (unescaped.startsWith('```')) {
    unescaped = unescaped.replace(/^```[a-zA-Z]*\n?/i, '').replace(/\n?```$/i, '').trim();
  }

  const firstBrace = Math.min(
    unescaped.indexOf('{') !== -1 ? unescaped.indexOf('{') : Infinity,
    unescaped.indexOf('[') !== -1 ? unescaped.indexOf('[') : Infinity
  );
  const lastBrace = Math.max(unescaped.lastIndexOf('}'), unescaped.lastIndexOf(']'));

  if (firstBrace !== Infinity && lastBrace !== -1 && lastBrace > firstBrace) {
    const possibleJson = unescaped.substring(firstBrace, lastBrace + 1);
    try {
      const parsed = JSON.parse(possibleJson);
      const isStructuredObject = parsed && typeof parsed === 'object' && !Array.isArray(parsed);
      const isObjectArray = Array.isArray(parsed) && parsed.length > 0 && parsed.every((item) => item && typeof item === 'object');
      if (!isStructuredObject && !isObjectArray) {
        return { isLeakedJson: false, fallbackMarkdown: '' };
      }
      let readableText = '';
      if (firstBrace > 0) {
        readableText += `${unescaped.substring(0, firstBrace).trim()}\n\n`;
      }

      if (Array.isArray(parsed)) {
        readableText += parsed
          .map((item) => (item && typeof item === 'object' ? Object.values(item).join('\n\n') : String(item)))
          .join('\n\n---\n\n');
      } else if (parsed && typeof parsed === 'object') {
        if (parsed.title) readableText += `# ${parsed.title}\n\n`;
        if (parsed.introduction) readableText += `${parsed.introduction}\n\n`;
        if (parsed.summary) readableText += `*${parsed.summary}*\n\n`;

        for (const [k, v] of Object.entries(parsed)) {
          if (k === 'title' || k === 'introduction' || k === 'summary' || k === 'type' || k === 'version') continue;
          const label = k.charAt(0).toUpperCase() + k.slice(1);
          if (typeof v === 'string') {
            readableText += `**${label}**: ${v}\n\n`;
          } else if (Array.isArray(v)) {
            readableText +=
              `**${label}**:\n` +
              v.map((item) => `- ${item && typeof item === 'object' ? Object.values(item).join(' - ') : String(item)}`).join('\n') +
              '\n\n';
          }
        }
      }

      return {
        isLeakedJson: true,
        fallbackMarkdown: readableText.trim() || 'Unable to display structured content.',
        rawPayload: possibleJson,
      };
    } catch {
      // Not valid JSON
    }
  }

  return { isLeakedJson: false, fallbackMarkdown: '' };
}

/**
 * Incremental parser for Abhyas AI plain-text stream protocol:
 * - `[CLEAR_STREAM]` mid-stream fallback reset
 * - `[MAIN_RESPONSE:type=<type>:v1]...[/MAIN_RESPONSE]`
 * - `[FOLLOWUP_QUESTIONS]...[/FOLLOWUP_QUESTIONS]`
 * - `[MCQ_KEYWORDS]...[/MCQ_KEYWORDS]`
 * - `[ACTION]...[/ACTION]`
 */
export class StructuredStreamEngine {
  constructor(traceId = 'mobile-trace') {
    this.traceId = traceId;
    this.reset();
  }

  reset() {
    this.state = ENGINE_STATES.SEARCHING;
    this.searchBuffer = '';
    this.currentBlockType = null;
    this.currentBlockSubtype = null;
    this.blockBuffer = '';

    this.snapshot = {
      textToRender: '',
      blocks: [],
      suggestions: [],
      actions: [],
      isBuffering: false,
      confidence: 1.0,
      telemetry: {
        startTime: Date.now(),
        chunkCount: 0,
        lastChunkTime: Date.now(),
        avgChunkProcessingMs: 0,
      },
    };
  }

  processChunk(chunk) {
    if (typeof chunk !== 'string' || !chunk) return this.getSnapshot();

    const chunkStartTime = nowMs();
    this.snapshot.telemetry.chunkCount += 1;
    this.snapshot.telemetry.lastChunkTime = Date.now();

    if (chunk.includes('[CLEAR_STREAM]')) {
      this.reset();
      chunk = chunk.substring(chunk.lastIndexOf('[CLEAR_STREAM]') + '[CLEAR_STREAM]'.length);
      if (!chunk) return this.getSnapshot();
    }

    let currentIndex = 0;
    const localChunk = this.searchBuffer + chunk;
    this.searchBuffer = '';

    while (currentIndex < localChunk.length) {
      if (this.state === ENGINE_STATES.SEARCHING) {
        const bracketIdx = localChunk.indexOf('[', currentIndex);

        if (bracketIdx === -1) {
          this.snapshot.textToRender += localChunk.substring(currentIndex);
          break;
        }

        this.snapshot.textToRender += localChunk.substring(currentIndex, bracketIdx);
        currentIndex = bracketIdx;

        const searchWindow = localChunk.substring(currentIndex, currentIndex + 60);

        const mainMatch = searchWindow.match(/^\[MAIN_RESPONSE(?:[:](type=[a-z0-9_:]+))?(?:[:](v\d+))?\]/i);
        if (mainMatch) {
          this.state = ENGINE_STATES.IN_MAIN_BLOCK;
          this.currentBlockType = 'MAIN_RESPONSE';

          const subtypeMatch = mainMatch[1];
          const versionMatch = mainMatch[2];
          const baseType = subtypeMatch ? subtypeMatch.split('=')[1] : 'prose';
          this.currentBlockSubtype = versionMatch ? `${baseType}:${versionMatch}` : baseType;

          this.blockBuffer = '';
          this.snapshot.isBuffering = true;
          this.snapshot.textToRender += `\n\n__STRUCTURED_BLOCK_${this.snapshot.blocks.length}__\n\n`;
          this.snapshot.blocks.push({ type: this.currentBlockSubtype, data: {} });

          currentIndex += mainMatch[0].length;
          continue;
        }

        const auxMatch = searchWindow.match(/^\[(FOLLOWUP_QUESTIONS|MCQ_KEYWORDS|ACTION)[^\]]*\]/);
        if (auxMatch) {
          this.state = ENGINE_STATES.IN_AUX_BLOCK;
          this.currentBlockType = auxMatch[1];
          this.blockBuffer = '';
          currentIndex += auxMatch[0].length;
          continue;
        }

        if (searchWindow.length < 60 && !searchWindow.includes(']')) {
          this.searchBuffer = localChunk.substring(currentIndex);
          break;
        }

        this.snapshot.textToRender += localChunk[currentIndex];
        currentIndex += 1;
      } else if (this.state === ENGINE_STATES.IN_MAIN_BLOCK) {
        const endTag = '[/MAIN_RESPONSE]';
        const endIdx = localChunk.indexOf(endTag, currentIndex);

        if (endIdx !== -1) {
          this.blockBuffer += localChunk.substring(currentIndex, endIdx);
          this._finalizeStructuredBlock(false);
          this.state = ENGINE_STATES.SEARCHING;
          this.currentBlockType = null;
          this.snapshot.isBuffering = false;
          currentIndex = endIdx + endTag.length;
        } else {
          const boundaryTags = ['[MAIN_RESPONSE:', '[FOLLOWUP_QUESTIONS', '[MCQ_KEYWORDS', '[ACTION'];
          let implicitEndIdx = -1;
          for (const tag of boundaryTags) {
            const idx = localChunk.indexOf(tag, currentIndex);
            if (idx !== -1 && (implicitEndIdx === -1 || idx < implicitEndIdx)) {
              implicitEndIdx = idx;
            }
          }

          if (implicitEndIdx !== -1 && this.blockBuffer.length + (implicitEndIdx - currentIndex) > 10) {
            this.blockBuffer += localChunk.substring(currentIndex, implicitEndIdx);
            this._finalizeStructuredBlock(true);
            this.state = ENGINE_STATES.SEARCHING;
            this.currentBlockType = null;
            this.snapshot.isBuffering = false;
            currentIndex = implicitEndIdx;
            continue;
          }

          const bracketIdx = localChunk.lastIndexOf('[');
          if (bracketIdx !== -1 && bracketIdx >= Math.max(currentIndex, localChunk.length - 25)) {
            this.blockBuffer += localChunk.substring(currentIndex, bracketIdx);
            this.searchBuffer = localChunk.substring(bracketIdx);
          } else {
            this.blockBuffer += localChunk.substring(currentIndex);
          }

          if (!this.currentBlockSubtype || !this.currentBlockSubtype.startsWith('mcq')) {
            this._extractFieldsProgressively();
          }
          break;
        }
      } else if (this.state === ENGINE_STATES.IN_AUX_BLOCK) {
        const endTag = `[/${this.currentBlockType}]`;
        const endIdx = localChunk.indexOf(endTag, currentIndex);

        if (endIdx !== -1) {
          this.blockBuffer += localChunk.substring(currentIndex, endIdx);
          this._parseAuxBlock();
          this.state = ENGINE_STATES.SEARCHING;
          this.currentBlockType = null;
          currentIndex = endIdx + endTag.length;
        } else {
          const bracketIdx = localChunk.lastIndexOf('[');
          if (bracketIdx !== -1 && bracketIdx >= Math.max(currentIndex, localChunk.length - 25)) {
            this.blockBuffer += localChunk.substring(currentIndex, bracketIdx);
            this.searchBuffer = localChunk.substring(bracketIdx);
          } else {
            this.blockBuffer += localChunk.substring(currentIndex);
          }
          break;
        }
      }
    }

    const duration = nowMs() - chunkStartTime;
    const prevAvg = this.snapshot.telemetry.avgChunkProcessingMs;
    const count = this.snapshot.telemetry.chunkCount;
    this.snapshot.telemetry.avgChunkProcessingMs = (prevAvg * (count - 1) + duration) / count;

    return this.getSnapshot();
  }

  _decodeJsonString(raw) {
    try {
      return JSON.parse(`"${raw}"`);
    } catch {
      return raw;
    }
  }

  _extractFieldsProgressively() {
    if (!this.currentBlockSubtype) return;
    const blockIndex = this.snapshot.blocks.length - 1;
    const currentData = { ...(this.snapshot.blocks[blockIndex]?.data || {}) };

    if (this.currentBlockSubtype.startsWith('structured_comparison') || this.currentBlockSubtype.startsWith('comparison')) {
      for (const field of ['title', 'summary', 'keyTakeaway']) {
        if (!currentData[field]) {
          const m = this.blockBuffer.match(new RegExp(`"${field}"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*?)"`));
          if (m) currentData[field] = this._decodeJsonString(m[1]);
        }
      }

      const aspects = [];
      const aspectRegex = /\{\s*"aspect"\s*:\s*"((?:[^"\\]|\\.)*?)"\s*,\s*"entity_1"\s*:\s*"((?:[^"\\]|\\.)*?)"\s*,\s*"entity_2"\s*:\s*"((?:[^"\\]|\\.)*?)"\s*\}/g;
      let match;
      while ((match = aspectRegex.exec(this.blockBuffer)) !== null) {
        aspects.push({
          aspect: this._decodeJsonString(match[1]),
          entity_1: this._decodeJsonString(match[2]),
          entity_2: this._decodeJsonString(match[3]),
        });
      }
      if (aspects.length > 0) currentData.aspects = aspects;

      if (this.blockBuffer.length > 500 && !currentData.title && aspects.length === 0) {
        this.snapshot.confidence = 0.5;
      }
    } else if (this.currentBlockSubtype.startsWith('prose')) {
      currentData.content = this._sanitizeProse(this.blockBuffer);
    }

    this.snapshot.blocks[blockIndex] = {
      type: this.currentBlockSubtype,
      data: currentData,
    };
  }

  _repairMCQPayload(buffer) {
    let repaired = String(buffer || '').trim();
    const mdMatch = repaired.match(/```json\s*([\s\S]*?)\s*```/i);
    if (mdMatch) {
      repaired = mdMatch[1].trim();
    } else {
      const firstBrace = Math.min(
        repaired.indexOf('{') !== -1 ? repaired.indexOf('{') : Infinity,
        repaired.indexOf('[') !== -1 ? repaired.indexOf('[') : Infinity
      );
      if (firstBrace > 0 && firstBrace !== Infinity) {
        repaired = repaired.substring(firstBrace);
      }
      const lastBrace = Math.max(repaired.lastIndexOf('}'), repaired.lastIndexOf(']'));
      if (lastBrace > 0 && lastBrace < repaired.length - 1) {
        repaired = repaired.substring(0, lastBrace + 1);
      }
    }

    // Repair unescaped literal newlines inside JSON strings
    let finalRepaired = '';
    let inString = false;
    let escapeNext = false;
    for (let i = 0; i < repaired.length; i += 1) {
      const ch = repaired[i];
      if (escapeNext) {
        finalRepaired += ch;
        escapeNext = false;
      } else if (ch === '\\') {
        finalRepaired += ch;
        escapeNext = true;
      } else if (ch === '"') {
        inString = !inString;
        finalRepaired += ch;
      } else if (ch === '\n' || ch === '\r') {
        finalRepaired += inString ? (ch === '\n' ? '\\n' : '\\r') : ch;
      } else {
        finalRepaired += ch;
      }
    }
    repaired = finalRepaired;

    if (repaired.includes('"questions"')) {
      if (!repaired.endsWith('}') && !repaired.endsWith(']')) {
        const lastCloseBrace = repaired.lastIndexOf('}');
        repaired = lastCloseBrace !== -1 ? `${repaired.substring(0, lastCloseBrace + 1)}]}` : '{"questions":[]}';
      }
      const lastBrace = Math.max(repaired.lastIndexOf('}'), repaired.lastIndexOf(']'));
      if (lastBrace > 0 && lastBrace < repaired.length - 1) {
        repaired = repaired.substring(0, lastBrace + 1);
      }
    }

    return repaired.replace(/,\s*([\]}])/g, '$1');
  }

  _normalizeMCQ(parsedData) {
    if (!parsedData) return { questions: [] };
    if (Array.isArray(parsedData)) return { questions: parsedData };
    if (parsedData.quiz) return { questions: parsedData.quiz };
    if (parsedData.mcq) return { questions: parsedData.mcq };
    if (parsedData.questions_list) return { questions: parsedData.questions_list };
    if (parsedData.questions) return parsedData;
    for (const key of Object.keys(parsedData)) {
      if (Array.isArray(parsedData[key])) return { questions: parsedData[key] };
    }
    return { questions: [] };
  }

  _finalizeStructuredBlock(isForced = false) {
    if (!this.currentBlockSubtype) return;

    if (this.currentBlockSubtype.startsWith('prose')) {
      this._extractFieldsProgressively();
      return;
    }

    const blockIndex = this.snapshot.blocks.length - 1;
    try {
      let cleanBuffer = this.blockBuffer;
      let parsed;

      if (this.currentBlockSubtype.startsWith('mcq')) {
        cleanBuffer = this._repairMCQPayload(cleanBuffer);
        parsed = this._normalizeMCQ(JSON.parse(cleanBuffer));
      } else {
        cleanBuffer = cleanBuffer.trim();
        if (cleanBuffer.startsWith('```')) {
          cleanBuffer = cleanBuffer.replace(/^```[a-zA-Z]*\n?/i, '').replace(/\n?```$/i, '').trim();
        }
        parsed = JSON.parse(cleanBuffer);
      }

      this.snapshot.blocks[blockIndex].data = parsed;
      if (isForced) {
        this.snapshot.blocks[blockIndex].isPartial = true;
        this.snapshot.blocks[blockIndex].parseRecovered = true;
      }
    } catch {
      if (this.currentBlockSubtype.startsWith('mcq')) {
        this.snapshot.blocks[blockIndex].data = { questions: [] };
      } else {
        this._extractFieldsProgressively();
      }
      if (this.snapshot.blocks[blockIndex]) {
        this.snapshot.blocks[blockIndex].isPartial = true;
        this.snapshot.blocks[blockIndex].parseRecovered = true;
        this.snapshot.blocks[blockIndex].parseError = true;
      }
    }
  }

  finalizeStream() {
    try {
      if (this.state === ENGINE_STATES.IN_MAIN_BLOCK) {
        if (this.searchBuffer) {
          this.blockBuffer += this.searchBuffer;
          this.searchBuffer = '';
        }
        this._finalizeStructuredBlock(true);
      } else if (this.state === ENGINE_STATES.IN_AUX_BLOCK) {
        if (this.searchBuffer) {
          this.blockBuffer += this.searchBuffer;
          this.searchBuffer = '';
        }
        this._parseAuxBlock();
      }
    } finally {
      if (this.state === ENGINE_STATES.SEARCHING && this.searchBuffer) {
        this.snapshot.textToRender += this.searchBuffer;
      }
      this.state = ENGINE_STATES.SEARCHING;
      this.snapshot.isBuffering = false;
      this.blockBuffer = '';
      this.searchBuffer = '';
      this.currentBlockType = null;
      this.currentBlockSubtype = null;
    }
  }

  _sanitizeProse(rawText) {
    if (!rawText) return '';
    return rawText
      .trim()
      .replace(/\[\/?MAIN_RESPONSE.*?\]/g, '')
      .replace(/\[\/?FOLLOWUP_QUESTIONS.*?\]/g, '')
      .replace(/\[\/?MCQ_KEYWORDS.*?\]/g, '')
      .replace(/^["'\s]+/, '');
  }

  _parseAuxBlock() {
    try {
      if (this.currentBlockType === 'ACTION') {
        const actionObj = JSON.parse(this.blockBuffer);
        this.snapshot.actions.push(actionObj);
        return;
      }

      const strings = [];
      const strRegex = /"((?:[^"\\]|\\.)*?)"/g;
      let match;
      while ((match = strRegex.exec(this.blockBuffer)) !== null) {
        strings.push(this._decodeJsonString(match[1]));
      }

      if (this.currentBlockType === 'FOLLOWUP_QUESTIONS') {
        this.snapshot.suggestions = strings;
      } else if (this.currentBlockType === 'MCQ_KEYWORDS') {
        this.snapshot.actions.push({ type: 'practice_mcq', keywords: strings });
      }
    } catch {
      // Ignore malformed aux block cleanly
    }
  }

  getSnapshot() {
    return {
      ...this.snapshot,
      textToRender: cleanLeakedSections(this.snapshot.textToRender || ''),
      blocks: [...this.snapshot.blocks],
      suggestions: [...this.snapshot.suggestions],
      actions: [...this.snapshot.actions],
    };
  }
}

/** One-shot helper for complete text responses. */
export function parseStructuredChatResponse(rawText, traceId = 'mobile-once') {
  const engine = new StructuredStreamEngine(traceId);
  if (typeof rawText === 'string' && rawText) {
    engine.processChunk(rawText);
  }
  engine.finalizeStream();
  return engine.getSnapshot();
}
