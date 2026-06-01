// ═══ Constants ═══
const DEBOUNCE_MS = 150;
const MIN_PREFIX_LENGTH = 2;
const MIN_LINE_PREFIX = 3;
const MIN_TOKEN_LENGTH = 2;
const SCAN_RANGE = 200;

// ═══ Caches ═══
let _tokenCache = new Map();
let _bigramCache = new Map();
let _cacheVersion = -1;

// ═══ Snippet Tables ═══
const SNIPPETS = {
    'c': {
        'for': ' (int i = 0; i < n; i++) {\n    \n}',
        'while': ' () {\n    \n}',
        'if': ' () {\n    \n}',
        'else': ' {\n    \n}',
        'switch': ' () {\n    case :\n        break;\n    default:\n        break;\n}',
        'struct': '  {\n    \n};',
        '#include': ' <iostream>'
    },
    'cpp': {
        'for': ' (int i = 0; i < n; i++) {\n    \n}',
        'while': ' () {\n    \n}',
        'if': ' () {\n    \n}',
        'else': ' {\n    \n}',
        'switch': ' () {\n    case :\n        break;\n    default:\n        break;\n}',
        'struct': '  {\n    \n};',
        'class': '  {\npublic:\n    \n};',
        '#include': ' <iostream>',
        'cout': ' << "" << endl;',
        'cin': ' >> ;'
    },
    'java': {
        'for': ' (int i = 0; i < n; i++) {\n    \n}',
        'while': ' () {\n    \n}',
        'if': ' () {\n    \n}',
        'switch': ' () {\n    case :\n        break;\n    default:\n        break;\n}',
        'class': '  {\n    \n}',
        'public': ' void () {\n    \n}',
        'private': ' void () {\n    \n}',
        'try': ' {\n    \n} catch (Exception e) {\n    \n}',
        'System': '.out.println();'
    },
    'javascript': {
        'for': ' (let i = 0; i < n; i++) {\n    \n}',
        'while': ' () {\n    \n}',
        'if': ' () {\n    \n}',
        'switch': ' () {\n    case :\n        break;\n    default:\n        break;\n}',
        'function': '  () {\n    \n}',
        'const': '  = ;',
        'let': '  = ;',
        'class': '  {\n    constructor() {\n        \n    }\n}',
        'try': ' {\n    \n} catch (e) {\n    \n}',
        'console': '.log();',
        'async': ' function () {\n    \n}'
    },
    'typescript': {
        'for': ' (let i = 0; i < n; i++) {\n    \n}',
        'while': ' () {\n    \n}',
        'if': ' () {\n    \n}',
        'switch': ' () {\n    case :\n        break;\n    default:\n        break;\n}',
        'function': '  () {\n    \n}',
        'const': '  = ;',
        'let': '  = ;',
        'class': '  {\n    constructor() {\n        \n    }\n}',
        'try': ' {\n    \n} catch (e) {\n    \n}',
        'console': '.log();',
        'async': ' function () {\n    \n}'
    },
    'python': {
        'for': '  in range():',
        'while': '  :',
        'if': '  :',
        'elif': '  :',
        'else': ':',
        'def': '  ():',
        'class': '  :\n    def __init__(self):',
        'try': ':\n    pass\nexcept Exception as e:',
        'with': '  as :',
        'print': '()',
        'import': ' '
    },
    'go': {
        'for': '  := 0;  < n; ++ {\n    \n}',
        'if': '  {\n    \n}',
        'func': '  () {\n    \n}',
        'switch': '  {\n    case :\n    default:\n}',
        'struct': '  {\n    \n}',
        'fmt': '.Println()',
        'package': ' main'
    },
    'rust': {
        'for': '  in  {\n    \n}',
        'if': '  {\n    \n}',
        'fn': '  () {\n    \n}',
        'let': '  = ;',
        'match': '  {\n    _ => {},\n}',
        'struct': '  {\n    \n}',
        'impl': '  {\n    \n}',
        'println': '!("");'
    },
    'csharp': {
        'for': ' (int i = 0; i < n; i++) {\n    \n}',
        'while': ' () {\n    \n}',
        'if': ' () {\n    \n}',
        'class': '  {\n    \n}',
        'public': ' void () {\n    \n}',
        'try': ' {\n    \n} catch (Exception e) {\n    \n}',
        'Console': '.WriteLine();',
        'foreach': ' (var item in ) {\n    \n}'
    },
    'ruby': {
        'def': '  \n    \nend',
        'class': '  \n    \nend',
        'if': '  \n    \nend',
        'while': '  \n    \nend',
        'do': ' |item|\n    \nend',
        'puts': ' ""'
    },
    'php': {
        'for': ' ($i = 0; $i < $n; $i++) {\n    \n}',
        'while': ' () {\n    \n}',
        'if': ' () {\n    \n}',
        'function': '  () {\n    \n}',
        'class': '  {\n    \n}',
        'foreach': ' ($ as $) {\n    \n}',
        'echo': ' "";',
        'try': ' {\n    \n} catch (Exception $e) {\n    \n}'
    },
    'swift': {
        'for': '  in  {\n    \n}',
        'while': '  {\n    \n}',
        'if': '  {\n    \n}',
        'func': '  () {\n    \n}',
        'class': '  {\n    \n}',
        'switch': '  {\n    case :\n        break\n    default:\n        break\n}',
        'guard': ' let  =  else {\n    return\n}',
        'print': '()'
    },
    'shell': {
        'for': '  in ; do\n    \ndone',
        'while': '  ; do\n    \ndone',
        'if': '  ; then\n    \nfi',
        'function': '  () {\n    \n}',
        'case': '  in\n    *)\n        ;;\nesac',
        'echo': ' ""'
    },
    'kotlin': {
        'for': ' (i in 0 until n) {\n    \n}',
        'fun': '  () {\n    \n}',
        'if': ' () {\n    \n}',
        'class': '  {\n    \n}',
        'when': ' () {\n    else -> {}\n}',
        'val': '  = ',
        'var': '  = ',
        'println': '()'
    },
    'lua': {
        'for': '  = 1,  do\n    \nend',
        'while': '  do\n    \nend',
        'if': '  then\n    \nend',
        'function': '  ()\n    \nend',
        'local': '  = ',
        'print': '()'
    },
    'scala': {
        'for': ' ( <- ) {\n    \n}',
        'def': '  () = {\n    \n}',
        'class': '  {\n    \n}',
        'if': ' () {\n    \n}',
        'val': '  = ',
        'var': '  = ',
        'object': '  {\n    \n}',
        'println': '()'
    },
    'r': {
        'for': ' ( in ) {\n    \n}',
        'while': ' () {\n    \n}',
        'if': ' () {\n    \n}',
        'function': '  <- function() {\n    \n}',
        'print': '()',
        'library': '()'
    },
    'pascal': {
        'for': '  := 1 to  do\nbegin\n    \nend;',
        'while': '  do\nbegin\n    \nend;',
        'if': '  then\nbegin\n    \nend;',
        'procedure': '  ;\nbegin\n    \nend;',
        'function': '  : ;\nbegin\n    \nend;',
        'begin': '\n    \nend.',
        'writeln': '();'
    },
    'perl': {
        'for': ' my $ (0..$) {\n    \n}',
        'while': ' () {\n    \n}',
        'if': ' () {\n    \n}',
        'sub': '  {\n    \n}',
        'foreach': ' my $ (@) {\n    \n}',
        'print': ' "";'
    }
};

const TOKEN_REGEX = /[a-zA-Z_$][a-zA-Z0-9_$]*/g;

const InlineSuggestEngine = {
    async provide(model, position) {
        // Debounce
        await new Promise(resolve => setTimeout(resolve, DEBOUNCE_MS));

        const makeItem = (text) => ({
            insertText: text,
            range: {
                startLineNumber: position.lineNumber,
                startColumn: position.column,
                endLineNumber: position.lineNumber,
                endColumn: position.column
            }
        });

        // 1. Build Caches
        this._buildCaches(model);

        // 2. Prepare Context
        const context = {
            model,
            position,
            lineContent: model.getLineContent(position.lineNumber),
            prefix: this._getCurrentPrefix(model, position),
            linePrefix: this._getLineTextBefore(model, position),
            langId: model.getLanguageId(),
            prevWord: this._getPreviousWord(model, position)
        };

        // Filter: Do not suggest anything on completely empty lines if there's no prefix
        if (!context.prefix && context.linePrefix.trim() === '') {
             return null;
        }

        // 3. Orchestrator: Evaluate Strategies
        const strategies = [
            this._snippetCompletion,         // Snippets matching exactly word
            this._blockCloseCompletion,      // Automatically close blocks { [ (
            this._functionSignatureCompletion, // Complete arguments based on previous definitions
            this._editRepetition,            // Repeated assignments/statements
            this._smartContinuation,         // Line-based completion 
            this._bigramCompletion,          // Word prediction based on previous word
            this._wordCompletion             // Single word prediction based on prefix
        ];

        let bestSuggestion = null;
        let highestScore = -1;

        for (const strategy of strategies) {
            const suggestion = strategy.call(this, context);
            if (suggestion && suggestion.text) {
                if (suggestion.score > highestScore) {
                    highestScore = suggestion.score;
                    bestSuggestion = suggestion.text;
                    // If a strategy returns a very confident match (score >= 100), break early
                    if (suggestion.score >= 100) break;
                }
            }
        }

        if (bestSuggestion) {
            return { items: [makeItem(bestSuggestion)] };
        }

        return null;
    },

    _buildCaches(model) {
        if (model.getVersionId() === _cacheVersion) {
            return;
        }

        const text = model.getValue();
        _tokenCache.clear();
        _bigramCache.clear();
        
        let match;
        let prevToken = null;
        while ((match = TOKEN_REGEX.exec(text)) !== null) {
            const token = match[0];
            if (token.length >= MIN_TOKEN_LENGTH) {
                _tokenCache.set(token, (_tokenCache.get(token) || 0) + 1);
            }
            
            if (prevToken) {
                const bigram = `${prevToken} ${token}`;
                _bigramCache.set(bigram, (_bigramCache.get(bigram) || 0) + 1);
            }
            prevToken = token;
        }
        
        _cacheVersion = model.getVersionId();
    },

    _getCurrentPrefix(model, position) {
        const lineContent = model.getLineContent(position.lineNumber);
        const textBeforeCursor = lineContent.substring(0, position.column - 1);
        const match = textBeforeCursor.match(/[a-zA-Z_$][a-zA-Z0-9_$]*$/);
        return match ? match[0] : "";
    },

    _getLineTextBefore(model, position) {
        const lineContent = model.getLineContent(position.lineNumber);
        return lineContent.substring(0, position.column - 1);
    },

    _getPreviousWord(model, position) {
        const lineContent = model.getLineContent(position.lineNumber);
        const textBeforeCursor = lineContent.substring(0, position.column - 1);
        const words = textBeforeCursor.trim().split(/[^a-zA-Z0-9_$]+/);
        
        const prefix = this._getCurrentPrefix(model, position);
        if (prefix && words.length >= 2) {
            return words[words.length - 2]; // Word before the current being typed
        } else if (!prefix && words.length >= 1) {
            return words[words.length - 1]; // Last word typed before space
        }
        return null;
    },

    // ═══ STRATEGIES ═══

    _snippetCompletion(context) {
        const words = context.linePrefix.split(/[\s]/);
        const lastWord = words[words.length - 1];

        if (lastWord.length === 0) return null;

        const langSnippets = SNIPPETS[context.langId];
        if (!langSnippets) return null;
        
        const snippetText = langSnippets[lastWord];
        if (snippetText) {
            // High priority (100) because it's a specific exact-match snippet
            return { text: snippetText, score: 100 };
        }
        return null;
    },

    _blockCloseCompletion(context) {
        const line = context.linePrefix.trim();
        if (line === '{' || line === '[' || line === '(') {
            const closeMap = { '{': '}', '[': ']', '(': ')' };
            // High priority for simple structural closing
            return { text: closeMap[line], score: 95 };
        }
        return null;
    },

    _functionSignatureCompletion(context) {
        if (!context.prefix) return null;
        
        const text = context.model.getValue();
        let match;
        let bestSig = null;
        let bestScore = -1;
        
        // Naive function signature extraction based on current prefix
        const sigRegex = new RegExp(`(${context.prefix}[a-zA-Z0-9_$]*)\\s*\\(([^)]*)\\)`, 'g');
        while ((match = sigRegex.exec(text)) !== null) {
            const funcName = match[1];
            const args = match[2];
            
            if (funcName.startsWith(context.prefix)) {
                const cleanArgs = this._cleanArgsForCall(args, context.langId);
                
                // If it's a match, provide the rest of the func name and signature
                const suffix = funcName.substring(context.prefix.length);
                const suggestion = cleanArgs ? `${suffix}( ${cleanArgs} )` : `${suffix}()`;
                
                const score = 90; // specific structural prediction
                if (score > bestScore) {
                    bestScore = score;
                    bestSig = suggestion;
                }
            }
        }
        
        return bestSig ? { text: bestSig, score: bestScore } : null;
    },

    _cleanArgsForCall(argsStr, langId) {
        if (!argsStr || argsStr.trim() === '') return '';
        
        // Split arguments by comma
        const args = argsStr.split(',');
        const cleanedArgs = args.map(arg => {
            // Remove default values (anything after = )
            let cleaned = arg.split('=')[0].trim();
            
            if (['python', 'typescript'].includes(langId)) {
                // In Python/TS, type comes after ':' (e.g., "start: Vertex")
                return cleaned.split(':')[0].trim();
            } else {
                // For C/C++/Java/etc, extract the last valid word (identifier)
                const words = cleaned.trim().split(/[^a-zA-Z0-9_$]+/);
                const validWords = words.filter(w => w.length > 0);
                return validWords.length > 0 ? validWords[validWords.length - 1] : cleaned;
            }
        });
        
        return cleanedArgs.join(', ');
    },

    _editRepetition(context) {
        // Example: Previous line was `let x = obj.x;`, user types `let y = ` -> suggest `obj.y;`
        if (context.position.lineNumber > 1) {
            const prevLine = context.model.getLineContent(context.position.lineNumber - 1).trim();
            const currLine = context.linePrefix.trim();
            
            const assignmentRegex = /^([a-zA-Z_$][a-zA-Z0-9_$]*)\s*(:|=)\s*(.+)$/;
            const prevMatch = prevLine.match(assignmentRegex);
            const currMatch = currLine.match(/^([a-zA-Z_$][a-zA-Z0-9_$]*)\s*(:|=)\s*$/);
            
            if (prevMatch && currMatch && prevMatch[2] === currMatch[2]) {
                const prevTarget = prevMatch[1];
                const prevVal = prevMatch[3];
                const currTarget = currMatch[1];
                
                if (prevVal.includes(prevTarget)) {
                    // Primitive structural substitution
                    const newVal = prevVal.replaceAll(prevTarget, currTarget);
                    return { text: newVal, score: 85 };
                }
            }
        }
        return null;
    },

    _smartContinuation(context) {
        const linePrefix = context.linePrefix.trimStart();
        if (linePrefix.length < MIN_LINE_PREFIX) return null;
        
        let bestMatch = null;
        let bestScore = -1;
        
        const startLine = Math.max(1, context.position.lineNumber - SCAN_RANGE);
        const endLine = Math.min(context.model.getLineCount(), context.position.lineNumber + SCAN_RANGE);
        
        for (let i = startLine; i <= endLine; i++) {
            if (i === context.position.lineNumber) continue;
            
            const line = context.model.getLineContent(i).trimStart();
            if (line.startsWith(linePrefix) && line.length > linePrefix.length) {
                // Score based on proximity to current line
                const distance = Math.abs(i - context.position.lineNumber);
                const score = 80 - (distance * 0.5); // Max 80, decays with distance
                if (score > bestScore) {
                    bestScore = score;
                    bestMatch = line.substring(linePrefix.length);
                }
            }
        }
        return bestMatch ? { text: bestMatch, score: bestScore } : null;
    },

    _bigramCompletion(context) {
        // Only trigger bigram if not actively typing a word (i.e. just pressed space)
        if (context.prefix || !context.prevWord) return null; 

        let bestMatch = null;
        let bestScore = -1;

        for (const [bigram, count] of _bigramCache.entries()) {
            if (bigram.startsWith(context.prevWord + ' ')) {
                const nextWord = bigram.split(' ')[1];
                if (!nextWord) continue;
                
                const score = 60 + Math.min(count, 10); // Base 60, max 70 based on frequency
                if (score > bestScore) {
                    bestScore = score;
                    bestMatch = nextWord;
                }
            }
        }
        return bestMatch ? { text: bestMatch, score: bestScore } : null;
    },

    _wordCompletion(context) {
        if (context.prefix.length < MIN_PREFIX_LENGTH) return null;

        let bestMatch = null;
        let bestScore = -1;

        for (const [token, count] of _tokenCache.entries()) {
            if (token === context.prefix) continue;
            if (token.startsWith(context.prefix)) {
                let score = 40 + Math.min(count, 5); // Base 40, frequency slightly boosts
                
                // Scope-aware ranking (Local context boost)
                const distance = this._findClosestDistance(context.model, context.position.lineNumber, token);
                if (distance < 20) score += 15; // +15 if very close
                else if (distance < 50) score += 5; // +5 if somewhat close

                if (score > bestScore) {
                    bestScore = score;
                    bestMatch = token.substring(context.prefix.length);
                }
            }
        }
        return bestMatch ? { text: bestMatch, score: bestScore } : null;
    },
    
    _findClosestDistance(model, currentLine, token) {
        let minDistance = Infinity;
        const start = Math.max(1, currentLine - SCAN_RANGE);
        const end = Math.min(model.getLineCount(), currentLine + SCAN_RANGE);
        for(let i = start; i <= end; i++) {
            if (i === currentLine) continue;
            if (model.getLineContent(i).includes(token)) {
                const dist = Math.abs(currentLine - i);
                if (dist < minDistance) minDistance = dist;
            }
        }
        return minDistance;
    }
};

export default InlineSuggestEngine;
