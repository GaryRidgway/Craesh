const pass1CraeshKeysLongestFirst = Object.keys(pass1CraeshToEng).sort((a, b) => b.length - a.length);
const pass2CraeshKeysLongestFirst = Object.keys(pass2CraeshToEng).sort((a, b) => b.length - a.length);

const lexiconEngKeysLongestFirst = Object.keys(lexiconEngToCraesh).sort((a, b) => b.length - a.length);
const lexiconCraeshKeysLongestFirst = Object.keys(lexiconCraeshToEng).sort((a, b) => b.length - a.length);

function craeshCipher(input, mode = "encode", options = {}) {
  const text = String(input).toLowerCase();
  const debug = !!options.debug;

  if (mode === "encode") {
    return debug ? encodeCraeshDebug(text) : encodeCraesh(text);
  }

  if (mode === "decode") {
    return debug ? decodeCraeshDebug(text) : decodeCraesh(text);
  }

  throw new Error(`Invalid mode "${mode}". Use "encode" or "decode".`);
}

function encodeCraesh(text) {
  return encodeCore(text, false).result;
}

function decodeCraesh(text) {
  return decodeCore(text, false).result;
}

function encodeCraeshDebug(text) {
  const encoded = encodeCore(text, true);

  return {
    mode: "encode",
    original: text,
    lexiconMatches: encoded.lexiconMatches,
    pass1Matches: encoded.pass1Matches,
    pass2Matches: encoded.pass2Matches,
    final: encoded.result
  };
}

function decodeCraeshDebug(text) {
  const decoded = decodeCore(text, true);

  return {
    mode: "decode",
    original: text,
    lexiconMatches: decoded.lexiconMatches,
    pass1Matches: decoded.pass1Matches,
    pass2Matches: decoded.pass2Matches,
    final: decoded.result
  };
}

function encodeCore(text, collectDebug = false) {
  const chars = Array.from(text);
  const locked = new Array(chars.length).fill(false);
  const output = new Array(chars.length).fill(null);

  const lexiconMatches = [];
  const pass1Matches = [];
  const pass2Matches = [];

  // 1. Lexicon pass first, longest match first, lock consumed source chars
  for (const eng of lexiconEngKeysLongestFirst) {
    const craesh = lexiconEngToCraesh[eng];
    const len = eng.length;

    for (let i = 0; i <= chars.length - len; i++) {
      if (!canMatchAt(chars, locked, i, eng)) continue;

      const segment = chars.slice(i, i + len).join("");
      if (segment === eng && isWholeWordBoundary(chars, i, len)) {
        output[i] = craesh;
        locked[i] = true;

        for (let j = 1; j < len; j++) {
          locked[i + j] = true;
          output[i + j] = "";
        }

        if (collectDebug) {
          lexiconMatches.push({
            index: i,
            from: eng,
            to: craesh
          });
        }
      }
    }
  }

  // 2. Pass 1 on remaining unlocked source chars
  for (const [eng, craesh] of Object.entries(pass1EngToCraesh)) {
    const len = eng.length;

    for (let i = 0; i <= chars.length - len; i++) {
      if (!canMatchAt(chars, locked, i, eng)) continue;

      const segment = chars.slice(i, i + len).join("");
      if (segment === eng) {
        output[i] = craesh;
        locked[i] = true;

        for (let j = 1; j < len; j++) {
          locked[i + j] = true;
          output[i + j] = "";
        }

        if (collectDebug) {
          pass1Matches.push({
            index: i,
            from: eng,
            to: craesh
          });
        }
      }
    }
  }

  // 3. Pass 2 on remaining unlocked single source chars
  for (let i = 0; i < chars.length; i++) {
    if (output[i] !== null) continue;

    const ch = chars[i];
    const mapped = pass2EngToCraesh[ch] ?? ch;
    output[i] = mapped;

    if (collectDebug && mapped !== ch) {
      pass2Matches.push({
        index: i,
        from: ch,
        to: mapped
      });
    }
  }

  return {
    result: output.join(""),
    lexiconMatches,
    pass1Matches,
    pass2Matches
  };
}

function decodeCore(text, collectDebug = false) {
  let i = 0;
  let result = "";

  const lexiconMatches = [];
  const pass1Matches = [];
  const pass2Matches = [];

  while (i < text.length) {
    let matched = false;

    // 1. Lexicon first, longest match first
    for (const key of lexiconCraeshKeysLongestFirst) {
      if (text.startsWith(key, i) && isWholeWordBoundaryInString(text, i, key.length)) {
        const eng = lexiconCraeshToEng[key];
        result += eng;

        if (collectDebug) {
          lexiconMatches.push({
            index: i,
            from: key,
            to: eng
          });
        }

        i += key.length;
        matched = true;
        break;
      }
    }

    if (matched) continue;

    // 2. Pass 1 reverse
    for (const key of pass1CraeshKeysLongestFirst) {
      if (text.startsWith(key, i)) {
        const eng = pass1CraeshToEng[key];
        result += eng;

        if (collectDebug) {
          pass1Matches.push({
            index: i,
            from: key,
            to: eng
          });
        }

        i += key.length;
        matched = true;
        break;
      }
    }

    if (matched) continue;

    // 3. Pass 2 reverse
    for (const key of pass2CraeshKeysLongestFirst) {
      if (text.startsWith(key, i)) {
        const eng = pass2CraeshToEng[key];
        result += eng;

        if (collectDebug) {
          pass2Matches.push({
            index: i,
            from: key,
            to: eng
          });
        }

        i += key.length;
        matched = true;
        break;
      }
    }

    if (matched) continue;

    // Preserve punctuation / spaces / unknown chars
    result += text[i];
    i += 1;
  }

  return {
    result,
    lexiconMatches,
    pass1Matches,
    pass2Matches
  };
}

function canMatchAt(chars, locked, startIndex, token) {
  const len = token.length;

  for (let j = 0; j < len; j++) {
    if (locked[startIndex + j]) return false;
  }

  return true;
}

function isWholeWordBoundary(chars, startIndex, len) {
  const before = startIndex === 0 ? "" : chars[startIndex - 1];
  const after = startIndex + len >= chars.length ? "" : chars[startIndex + len];

  return isBoundaryChar(before) && isBoundaryChar(after);
}

function isWholeWordBoundaryInString(text, startIndex, len) {
  const before = startIndex === 0 ? "" : text[startIndex - 1];
  const after = startIndex + len >= text.length ? "" : text[startIndex + len];

  return isBoundaryChar(before) && isBoundaryChar(after);
}

function isBoundaryChar(ch) {
  return ch === "" || /[\s.,!?;:'"()\-]/.test(ch);
}