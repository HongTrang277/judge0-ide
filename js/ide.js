import { usePuter } from "./puter.js";
import configuration from "./configuration.js";

const API_KEY = "";

const AUTH_HEADERS = API_KEY ? {
    "Authorization": `Bearer ${API_KEY}`
} : {};

const CE = "CE";
const EXTRA_CE = "EXTRA_CE";

// Lấy IP/Hostname động của máy chủ chạy Frontend để gọi về Backend cục bộ
const IS_LOCALHOST = ["localhost", "127.0.0.1", "::1"].includes(window.location.hostname);
const JUDGE0_API_BASE_URL = IS_LOCALHOST ? "http://localhost:2358" : `${window.location.origin}/judge0-api`;

const AUTHENTICATED_CE_BASE_URL = JUDGE0_API_BASE_URL;
const AUTHENTICATED_EXTRA_CE_BASE_URL = JUDGE0_API_BASE_URL;

var AUTHENTICATED_BASE_URL = {};
AUTHENTICATED_BASE_URL[CE] = AUTHENTICATED_CE_BASE_URL;
AUTHENTICATED_BASE_URL[EXTRA_CE] = AUTHENTICATED_EXTRA_CE_BASE_URL;

const UNAUTHENTICATED_CE_BASE_URL = JUDGE0_API_BASE_URL;
const UNAUTHENTICATED_EXTRA_CE_BASE_URL = JUDGE0_API_BASE_URL;

var UNAUTHENTICATED_BASE_URL = {};
UNAUTHENTICATED_BASE_URL[CE] = UNAUTHENTICATED_CE_BASE_URL;
UNAUTHENTICATED_BASE_URL[EXTRA_CE] = UNAUTHENTICATED_EXTRA_CE_BASE_URL;

const INITIAL_WAIT_TIME_MS = 0;
const WAIT_TIME_FUNCTION = i => 100;
const MAX_PROBE_REQUESTS = 600;

var fontSize = 13;

var layout;

export var sourceEditor;
var stdinEditor;
var stdoutEditor;

var $selectLanguage;
var $compilerOptions;
var $commandLineArguments;
var $runBtn;
var $statusLine;

var timeStart;

var sqliteAdditionalFiles;
var languages = {};
var isMobile = false;

var layoutConfig = {
    settings: {
        showPopoutIcon: false,
        reorderEnabled: true
    },
    content: [{
        type: configuration.get("appOptions.mainLayout"),
        content: [{
            type: "component",
            width: 66,
            componentName: "source",
            id: "source",
            title: "Source Code",
            isClosable: false,
            componentState: {
                readOnly: false
            }
        }, {
            type: configuration.get("appOptions.assistantLayout"),
            title: "AI Assistant and I/O",
            content: [configuration.get("appOptions.showAIAssistant") ? {
                type: "component",
                height: 66,
                componentName: "ai",
                id: "ai",
                title: "AI Assistant",
                isClosable: false,
                componentState: {
                    readOnly: false
                }
            } : null, {
                type: configuration.get("appOptions.ioLayout"),
                title: "I/O",
                content: [
                    configuration.get("appOptions.showInput") ? {
                        type: "component",
                        componentName: "stdin",
                        id: "stdin",
                        title: "Input",
                        isClosable: false,
                        componentState: {
                            readOnly: false
                        }
                    } : null, configuration.get("appOptions.showOutput") ? {
                        type: "component",
                        componentName: "stdout",
                        id: "stdout",
                        title: "Output",
                        isClosable: false,
                        componentState: {
                            readOnly: true
                        }
                    } : null].filter(Boolean)
            }].filter(Boolean)
        }]
    }]
};

var gPuterFile;

function encode(str) {
    return btoa(unescape(encodeURIComponent(str || "")));
}

function decode(bytes) {
    var escaped = escape(atob(bytes || ""));
    try {
        return decodeURIComponent(escaped);
    } catch {
        return unescape(escaped);
    }
}

function showError(title, content) {
    $("#judge0-site-modal #title").html(title);
    $("#judge0-site-modal .content").html(content);

    let reportTitle = encodeURIComponent(`Error on ${window.location.href}`);
    let reportBody = encodeURIComponent(
        `**Error Title**: ${title}\n` +
        `**Error Timestamp**: \`${new Date()}\`\n` +
        `**Origin**: ${window.location.href}\n` +
        `**Description**:\n${content}`
    );

    $("#report-problem-btn").attr("href", `https://github.com/judge0/ide/issues/new?title=${reportTitle}&body=${reportBody}`);
    $("#judge0-site-modal").modal("show");
}

function showHttpError(jqXHR) {
    showError(`${jqXHR.statusText} (${jqXHR.status})`, `<pre>${JSON.stringify(jqXHR, null, 4)}</pre>`);
}

function handleRunError(jqXHR) {
    showHttpError(jqXHR);
    $runBtn.removeClass("loading");
    if (isMobile) {
        $("#mobile-run-btn").removeClass("loading");
        $("#mobile-status-indicator").removeClass("show");
    }

    window.top.postMessage(JSON.parse(JSON.stringify({
        event: "runError",
        data: jqXHR
    })), "*");
}

function handleResult(data) {
    const tat = Math.round(performance.now() - timeStart);
    console.log(`It took ${tat}ms to get submission result.`);

    const status = data.status;
    const stdout = decode(data.stdout);
    const compileOutput = decode(data.compile_output);
    const time = (data.time === null ? "-" : data.time + "s");
    const memory = (data.memory === null ? "-" : data.memory + "KB");

    $statusLine.html(`${status.description}, ${time}, ${memory} (TAT: ${tat}ms)`);

    const output = [compileOutput, stdout].filter(x => x).join("\n").trimEnd();

    stdoutEditor.setValue(output);

    $runBtn.removeClass("loading");
    if (isMobile) {
        $("#mobile-run-btn").removeClass("loading");
        $("#mobile-status-indicator").addClass("show");
        $("#mobile-status-text").html(`<i class="check circle icon" style="color: var(--accent-success);"></i> ${status.description}`);
        setTimeout(() => {
            $("#mobile-status-indicator").removeClass("show");
        }, 4000);
    }

    window.top.postMessage(JSON.parse(JSON.stringify({
        event: "postExecution",
        status: data.status,
        time: data.time,
        memory: data.memory,
        output: output
    })), "*");
}

async function getSelectedLanguage() {
    return getLanguage(getSelectedLanguageFlavor(), getSelectedLanguageId())
}

function getSelectedLanguageId() {
    return parseInt($selectLanguage.val());
}

function getSelectedLanguageFlavor() {
    return $selectLanguage.find(":selected").attr("flavor");
}

function run() {
    if (sourceEditor.getValue().trim() === "") {
        showError("Error", "Source code can't be empty!");
        return;
    } else {
        $runBtn.addClass("loading");
        if (isMobile) {
            $("#mobile-run-btn").addClass("loading");
            $("#mobile-status-indicator").addClass("show");
            $("#mobile-status-text").html("<i class='spinner loading icon'></i> Running...");
        }
    }

    stdoutEditor.setValue("");
    $statusLine.html("");

    if (!isMobile) {
        let x = layout.root.getItemsById("stdout")[0];
        if (x) {
            x.parent.header.parent.setActiveContentItem(x);
        }
    } else {
        $(".mobile-bottom-nav .nav-item[data-tab='terminal']").click();
    }

    let sourceValue = encode(sourceEditor.getValue());
    let stdinValue = encode(stdinEditor.getValue());
    let languageId = getSelectedLanguageId();
    let compilerOptions = $compilerOptions.val();
    let commandLineArguments = $commandLineArguments.val();

    let flavor = getSelectedLanguageFlavor();

    if (languageId === 44) {
        sourceValue = sourceEditor.getValue();
    }

    let data = {
        source_code: sourceValue,
        language_id: languageId,
        stdin: stdinValue,
        compiler_options: compilerOptions,
        command_line_arguments: commandLineArguments,
        redirect_stderr_to_stdout: true
    };

    let sendRequest = function (data) {
        window.top.postMessage(JSON.parse(JSON.stringify({
            event: "preExecution",
            source_code: sourceEditor.getValue(),
            language_id: languageId,
            flavor: flavor,
            stdin: stdinEditor.getValue(),
            compiler_options: compilerOptions,
            command_line_arguments: commandLineArguments
        })), "*");

        timeStart = performance.now();
        $.ajax({
            url: `${AUTHENTICATED_BASE_URL[flavor]}/submissions?base64_encoded=true&wait=false`,
            type: "POST",
            contentType: "application/json",
            data: JSON.stringify(data),
            headers: AUTH_HEADERS,
            success: function (data, textStatus, request) {
                console.log(`Your submission token is: ${data.token}`);
                let region = request.getResponseHeader('X-Judge0-Region');
                setTimeout(fetchSubmission.bind(null, flavor, region, data.token, 1), INITIAL_WAIT_TIME_MS);
            },
            error: handleRunError
        });
    }

    if (languageId === 82) {
        if (!sqliteAdditionalFiles) {
            $.ajax({
                url: `./data/additional_files_zip_base64.txt`,
                contentType: "text/plain",
                success: function (responseData) {
                    sqliteAdditionalFiles = responseData;
                    data["additional_files"] = sqliteAdditionalFiles;
                    sendRequest(data);
                },
                error: handleRunError
            });
        }
        else {
            data["additional_files"] = sqliteAdditionalFiles;
            sendRequest(data);
        }
    } else {
        sendRequest(data);
    }
}

function fetchSubmission(flavor, region, submission_token, iteration) {
    if (iteration >= MAX_PROBE_REQUESTS) {
        handleRunError({
            statusText: "Maximum number of probe requests reached.",
            status: 504
        }, null, null);
        return;
    }

    $.ajax({
        url: `${UNAUTHENTICATED_BASE_URL[flavor]}/submissions/${submission_token}?base64_encoded=true`,
        headers: {
            "X-Judge0-Region": region
        },
        success: function (data) {
            if (data.status.id <= 2) { // In Queue or Processing
                $statusLine.html(data.status.description);
                setTimeout(fetchSubmission.bind(null, flavor, region, submission_token, iteration + 1), WAIT_TIME_FUNCTION(iteration));
            } else {
                handleResult(data);
            }
        },
        error: handleRunError
    });
}

function setSourceCodeName(name) {
    let lmTitle = $(".lm_title")[0];
    if (lmTitle) {
        lmTitle.innerText = name;
    }
}

function getSourceCodeName() {
    let lmTitle = $(".lm_title")[0];
    return lmTitle ? lmTitle.innerText : "main.cpp";
}

function openFile(content, filename) {
    clear();
    sourceEditor.setValue(content);
    selectLanguageForExtension(filename.split(".").pop());
    setSourceCodeName(filename);
}

function saveFile(content, filename) {
    const blob = new Blob([content], { type: "text/plain" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(link.href);
}

async function openAction() {
    if (usePuter()) {
        gPuterFile = await puter.ui.showOpenFilePicker();
        openFile(await (await gPuterFile.read()).text(), gPuterFile.name);
    } else {
        document.getElementById("open-file-input").click();
    }
}

async function saveAction() {
    if (usePuter()) {
        if (gPuterFile) {
            gPuterFile.write(sourceEditor.getValue());
        } else {
            gPuterFile = await puter.ui.showSaveFilePicker(sourceEditor.getValue(), getSourceCodeName());
            setSourceCodeName(gPuterFile.name);
        }
    } else {
        saveFile(sourceEditor.getValue(), getSourceCodeName());
    }
}

function setFontSizeForAllEditors(fontSize) {
    sourceEditor.updateOptions({ fontSize: fontSize });
    stdinEditor.updateOptions({ fontSize: fontSize });
    stdoutEditor.updateOptions({ fontSize: fontSize });
}

async function loadLangauges() {
    return new Promise((resolve, reject) => {
        let options = [];

        $.ajax({
            url: UNAUTHENTICATED_CE_BASE_URL + "/languages",
            success: function (data) {
                for (let i = 0; i < data.length; i++) {
                    let language = data[i];
                    let option = new Option(language.name, language.id);
                    option.setAttribute("flavor", CE);
                    option.setAttribute("langauge_mode", getEditorLanguageMode(language.name));

                    if (language.id !== 89) {
                        options.push(option);
                    }

                    if (language.id === DEFAULT_LANGUAGE_ID) {
                        option.selected = true;
                    }
                }
            },
            error: function (err) {
                console.warn("Failed to load CE languages:", err);
            }
        }).always(function () {
            $.ajax({
                url: UNAUTHENTICATED_EXTRA_CE_BASE_URL + "/languages",
                success: function (data) {
                    for (let i = 0; i < data.length; i++) {
                        let language = data[i];
                        let option = new Option(language.name, language.id);
                        option.setAttribute("flavor", EXTRA_CE);
                        option.setAttribute("langauge_mode", getEditorLanguageMode(language.name));

                        if (options.findIndex((t) => (t.text === option.text)) === -1 && language.id !== 89) {
                            options.push(option);
                        }
                    }
                },
                error: function (err) {
                    console.warn("Failed to load Extra CE languages:", err);
                }
            }).always(function () {
                options.sort((a, b) => a.text.localeCompare(b.text));
                $selectLanguage.append(options);
                if (isMobile) {
                    let listHtml = "";
                    options.forEach(opt => {
                        listHtml += `<div class="item mobile-lang-item" data-id="${opt.value}" data-flavor="${opt.getAttribute("flavor")}" style="padding: 12px 16px; cursor: pointer; font-size: 1.1em; color: var(--text-main) !important; border-bottom: 1px solid var(--border-color); display: block;">
                            ${opt.text}
                        </div>`;
                    });
                    $("#mobile-lang-list").html(listHtml);

                    // Add search filtering
                    $("#mobile-lang-search").on("input", function () {
                        const val = $(this).val().toLowerCase();
                        $(".mobile-lang-item").each(function () {
                            const text = $(this).text().toLowerCase();
                            $(this).toggle(text.includes(val));
                        });
                    });

                    // Item selection handler for mobile tap/click
                    $("#mobile-lang-list").off("click", ".mobile-lang-item").on("click", ".mobile-lang-item", function () {
                        const id = $(this).data("id");
                        const flavor = $(this).data("flavor");

                        selectLanguageByFlavorAndId(id, flavor);

                        $("#mobile-lang-text").text($(this).text().trim());
                        closeMobileLanguageSheet();
                    });

                    // Set initial name
                    const selectedOpt = $selectLanguage.find(":selected");
                    if (selectedOpt.length) {
                        $("#mobile-lang-text").text(selectedOpt.text().trim());
                    }
                }
                resolve();
            });
        });
    });
};

async function loadSelectedLanguage(skipSetDefaultSourceCodeName = false) {
    monaco.editor.setModelLanguage(sourceEditor.getModel(), $selectLanguage.find(":selected").attr("langauge_mode"));

    if (!skipSetDefaultSourceCodeName) {
        setSourceCodeName((await getSelectedLanguage()).source_file);
    }
}

function selectLanguageByFlavorAndId(languageId, flavor) {
    let option = $selectLanguage.find(`[value="${languageId}"][flavor="${flavor}"]`);
    if (option.length) {
        option.prop("selected", true);
        $selectLanguage.trigger("change", { skipSetDefaultSourceCodeName: true });
    }
}

function openMobileLanguageSheet() {
    const sheet = document.getElementById("mobile-lang-modal");
    if (!sheet) {
        return;
    }

    sheet.classList.add("open");
    sheet.setAttribute("aria-hidden", "false");
    document.body.classList.add("mobile-sheet-open");
}

function closeMobileLanguageSheet() {
    const sheet = document.getElementById("mobile-lang-modal");
    if (!sheet) {
        return;
    }

    sheet.classList.remove("open");
    sheet.setAttribute("aria-hidden", "true");
    document.body.classList.remove("mobile-sheet-open");
}

function focusMobileEditor(editor, containerId, options = {}) {
    if (!editor) {
        return;
    }

    const container = document.getElementById(containerId);
    const aggressive = !!options.aggressive;

    if (container && aggressive) {
        container.scrollIntoView({ block: "nearest", inline: "nearest" });
    }

    editor.focus();

    if (aggressive) {
        const position = editor.getPosition() || { lineNumber: 1, column: 1 };
        editor.setPosition(position);
        editor.revealPositionInCenterIfOutsideViewport(position);
    }

    if (!container) {
        return;
    }

    const tryFocusInput = function () {
        const input = container.querySelector("textarea.inputarea");
        if (input) {
            input.removeAttribute("readonly");
            input.focus({ preventScroll: true });
            if (aggressive) {
                input.click();
            }
        }
    };

    tryFocusInput();
    if (aggressive) {
        requestAnimationFrame(tryFocusInput);
        setTimeout(tryFocusInput, 50);
    }
}

function selectLanguageForExtension(extension) {
    let language = getLanguageForExtension(extension);
    selectLanguageByFlavorAndId(language.language_id, language.flavor);
}

async function getLanguage(flavor, languageId) {
    return new Promise((resolve, reject) => {
        if (languages[flavor] && languages[flavor][languageId]) {
            resolve(languages[flavor][languageId]);
            return;
        }

        $.ajax({
            url: `${UNAUTHENTICATED_BASE_URL[flavor]}/languages/${languageId}`,
            success: function (data) {
                if (!languages[flavor]) {
                    languages[flavor] = {};
                }

                languages[flavor][languageId] = data;
                resolve(data);
            },
            error: reject
        });
    });
}

function setDefaults() {
    setFontSizeForAllEditors(fontSize);
    sourceEditor.setValue(DEFAULT_SOURCE);
    stdinEditor.setValue(DEFAULT_STDIN);
    $compilerOptions.val(DEFAULT_COMPILER_OPTIONS);
    $commandLineArguments.val(DEFAULT_CMD_ARGUMENTS);

    $statusLine.html("");

    loadSelectedLanguage();
}

function clear() {
    sourceEditor.setValue("");
    stdinEditor.setValue("");
    $compilerOptions.val("");
    $commandLineArguments.val("");

    $statusLine.html("");
}

function refreshSiteContentHeight() {
    const navigationHeight = document.getElementById("judge0-site-navigation").offsetHeight;

    const siteContent = document.getElementById("judge0-site-content");
    siteContent.style.height = `${window.innerHeight}px`;
    siteContent.style.paddingTop = `${navigationHeight}px`;
}

function refreshLayoutSize() {
    refreshSiteContentHeight();
    if (layout) {
        layout.updateSize();
    }
}

window.addEventListener("resize", refreshLayoutSize);
document.addEventListener("DOMContentLoaded", async function () {
    isMobile = window.innerWidth < 768;

    $(".ui.selection.dropdown").dropdown();
    $("[data-content]").popup({
        lastResort: "left center"
    });

    refreshSiteContentHeight();

    console.log("Hey, Judge0 IDE is open-sourced: https://github.com/judge0/ide. Have fun!");

    $selectLanguage = $("#select-language");
    $selectLanguage.change(function (event, data) {
        let skipSetDefaultSourceCodeName = (data && data.skipSetDefaultSourceCodeName) || !!gPuterFile;
        loadSelectedLanguage(skipSetDefaultSourceCodeName);
        if (isMobile) {
            $("#mobile-lang-text").text($selectLanguage.find(":selected").text().trim());
        }
    });

    if (isMobile) {
        // Mobile language button triggers modal (already bound elsewhere)
        // No need for #mobile-select-language element which does not exist
    }

    await loadLangauges();

    $compilerOptions = $("#compiler-options");
    $commandLineArguments = $("#command-line-arguments");

    $runBtn = $("#run-btn");
    $runBtn.click(run);

    $("#open-file-input").change(function (e) {
        const selectedFile = e.target.files[0];
        if (selectedFile) {
            const reader = new FileReader();
            reader.onload = function (e) {
                openFile(e.target.result, selectedFile.name);
            };

            reader.onerror = function (e) {
                showError("Error", "Error reading file: " + e.target.error);
            };

            reader.readAsText(selectedFile);
        }
    });

    $statusLine = $("#judge0-status-line");

    $(document).on("keydown", "body", function (e) {
        if (e.metaKey || e.ctrlKey) {
            switch (e.key) {
                case "Enter":
                    e.preventDefault();
                    run();
                    break;
                case "s":
                    e.preventDefault();
                    saveAction();
                    break;
                case "o":
                    e.preventDefault();
                    openAction();
                    break;
                case "+":
                case "=":
                    e.preventDefault();
                    fontSize += 1;
                    setFontSizeForAllEditors(fontSize);
                    break;
                case "-":
                    e.preventDefault();
                    fontSize -= 1;
                    setFontSizeForAllEditors(fontSize);
                    break;
                case "0":
                    e.preventDefault();
                    fontSize = 13;
                    setFontSizeForAllEditors(fontSize);
                    break;
                case "`":
                    e.preventDefault();
                    sourceEditor.focus();
                    break;
            }
        }
    });

    require(["vs/editor/editor.main"], function (ignorable) {
        if (isMobile) {
            sourceEditor = monaco.editor.create(document.getElementById("mobile-source-editor-container"), {
                automaticLayout: true,
                scrollBeyondLastLine: true,
                language: "cpp",
                theme: "vs-dark",
                readOnly: false,
                minimap: { enabled: false },
                wordWrap: "on",
                wrappingIndent: "same",
                scrollbar: {
                    horizontal: "hidden",
                    alwaysConsumeMouseWheel: false
                },
                overviewRulerLanes: 0
            });

            sourceEditor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, run);

            stdinEditor = monaco.editor.create(document.getElementById("mobile-stdin-editor-container"), {
                automaticLayout: true,
                scrollBeyondLastLine: false,
                language: "plaintext",
                theme: "vs-dark",
                readOnly: false,
                minimap: { enabled: false },
                wordWrap: "on",
                wrappingIndent: "same",
                scrollbar: {
                    horizontal: "hidden",
                    alwaysConsumeMouseWheel: false
                },
                overviewRulerLanes: 0
            });

            stdoutEditor = monaco.editor.create(document.getElementById("mobile-stdout-editor-container"), {
                automaticLayout: true,
                scrollBeyondLastLine: false,
                readOnly: true,
                language: "plaintext",
                theme: "vs-dark",
                minimap: { enabled: false },
                wordWrap: "on",
                wrappingIndent: "same",
                scrollbar: {
                    horizontal: "hidden",
                    alwaysConsumeMouseWheel: false
                },
                overviewRulerLanes: 0
            });

            // Force focus into Monaco's hidden textarea so virtual keyboard appears on mobile
            $("#mobile-source-editor-container").on("click pointerup touchend", function () {
                focusMobileEditor(sourceEditor, "mobile-source-editor-container");
            });
            $("#mobile-keyboard-trigger").on("click pointerup touchend", function (event) {
                event.preventDefault();
                focusMobileEditor(sourceEditor, "mobile-source-editor-container", { aggressive: true });
            });

            $("#mobile-stdin-editor-container").on("click pointerup touchend", function () {
                focusMobileEditor(stdinEditor, "mobile-stdin-editor-container");
            });

            // Bind mobile UI tab switching
            $(".mobile-bottom-nav .nav-item").click(function () {
                $(".mobile-bottom-nav .nav-item").removeClass("active");
                $(this).addClass("active");

                const tabId = $(this).attr("data-tab");
                $(".mobile-tab-content").removeClass("active");
                $(`#mobile-tab-${tabId}`).addClass("active");

                if (tabId === "ai") {
                    $("#mobile-ai-chat-placeholder").append($("#judge0-chat-container"));
                }

                // Force Monaco Editors to layout properly when tabs become visible
                setTimeout(function () {
                    if (sourceEditor) sourceEditor.layout();
                    if (stdinEditor) stdinEditor.layout();
                    if (stdoutEditor) stdoutEditor.layout();
                }, 100);
            });

            // Bind accessory keys
            $(".accessory-key").click(function () {
                const text = $(this).attr("data-insert");
                if (sourceEditor) {
                    sourceEditor.trigger('keyboard', 'type', { text: text });
                    sourceEditor.focus();
                }
            });

            // Bind run button
            $("#mobile-run-btn").click(run);

            // Bind language selector
            $("#mobile-lang-btn").click(function () {
                openMobileLanguageSheet();
            });
            $("#mobile-lang-backdrop, #mobile-lang-close-btn").click(closeMobileLanguageSheet);

            // Bind file operations
            $("#mobile-file-menu-btn").click(function () {
                $("#mobile-file-modal").modal({
                    detachable: false,
                    transition: "slide up"
                }).modal("show");
            });
            $("#mobile-open-file-item").click(function () {
                $("#mobile-file-modal").modal("hide");
                openAction();
            });
            $("#mobile-save-file-item").click(function () {
                $("#mobile-file-modal").modal("hide");
                saveAction();
            });
            $("#mobile-theme-toggle-item").click(function () {
                $("#mobile-file-modal").modal("hide");
                $("#judge0-theme-toggle-btn").click();
            });

            setDefaults();
            window.top.postMessage({ event: "initialised" }, "*");
        } else {
            layout = new GoldenLayout(layoutConfig, $("#judge0-site-content"));

            layout.registerComponent("source", function (container, state) {
                sourceEditor = monaco.editor.create(container.getElement()[0], {
                    automaticLayout: true,
                    scrollBeyondLastLine: true,
                    readOnly: state.readOnly,
                    language: "cpp",
                    minimap: {
                        enabled: true
                    }
                });

                sourceEditor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, run);

                monaco.languages.registerInlineCompletionsProvider('*', {
                    provideInlineCompletions: async (model, position) => {
                        if (!puter.auth.isSignedIn() || !document.getElementById("judge0-inline-suggestions").checked || !configuration.get("appOptions.showAIAssistant")) {
                            return;
                        }

                        const textBeforeCursor = model.getValueInRange({
                            startLineNumber: 1,
                            startColumn: 1,
                            endLineNumber: position.lineNumber,
                            endColumn: position.column
                        });

                        const textAfterCursor = model.getValueInRange({
                            startLineNumber: position.lineNumber,
                            startColumn: position.column,
                            endLineNumber: model.getLineCount(),
                            endColumn: model.getLineMaxColumn(model.getLineCount())
                        });

                        const aiResponse = await puter.ai.chat([{
                            role: "user",
                            content: `You are a code completion assistant. Given the following context, generate the most likely code completion.

                        ### Code Before Cursor:
                        ${textBeforeCursor}

                        ### Code After Cursor:
                        ${textAfterCursor}

                        ### Instructions:
                        - Predict the next logical code segment.
                        - Ensure the suggestion is syntactically and contextually correct.
                        - Keep the completion concise and relevant.
                        - Do not repeat existing code.
                        - Provide only the missing code.
                        - **Respond with only the code, without markdown formatting.**
                        - **Do not include triple backticks (\`\`\`) or additional explanations.**

                        ### Completion:`.trim()
                        }], {
                            model: document.getElementById("judge0-chat-model-select").value,
                        });

                        let aiResponseValue = aiResponse?.toString().trim() || "";

                        if (Array.isArray(aiResponseValue)) {
                            aiResponseValue = aiResponseValue.map(v => v.text).join("\n").trim();
                        }

                        if (!aiResponseValue || aiResponseValue.length === 0) {
                            return;
                        }

                        return {
                            items: [{
                                insertText: aiResponseValue,
                                range: new monaco.Range(
                                    position.lineNumber,
                                    position.column,
                                    position.lineNumber,
                                    position.column
                                )
                            }]
                        };
                    },
                    handleItemDidShow: () => { },
                    freeInlineCompletions: () => { }
                });
            });

            layout.registerComponent("stdin", function (container, state) {
                stdinEditor = monaco.editor.create(container.getElement()[0], {
                    automaticLayout: true,
                    scrollBeyondLastLine: false,
                    readOnly: state.readOnly,
                    language: "plaintext",
                    minimap: {
                        enabled: false
                    }
                });
            });

            layout.registerComponent("stdout", function (container, state) {
                stdoutEditor = monaco.editor.create(container.getElement()[0], {
                    automaticLayout: true,
                    scrollBeyondLastLine: false,
                    readOnly: state.readOnly,
                    language: "plaintext",
                    minimap: {
                        enabled: false
                    }
                });
            });

            layout.registerComponent("ai", function (container, state) {
                container.getElement()[0].appendChild(document.getElementById("judge0-chat-container"));
            });

            layout.on("initialised", function () {
                setDefaults();
                refreshLayoutSize();
                window.top.postMessage({ event: "initialised" }, "*");
            });

            layout.init();
        }
    });

    let superKey = "⌘";
    if (!/(Mac|iPhone|iPod|iPad)/i.test(navigator.platform)) {
        superKey = "Ctrl";
    }

    [$runBtn].forEach(btn => {
        btn.attr("data-content", `${superKey}${btn.attr("data-content")}`);
    });

    document.querySelectorAll(".description").forEach(e => {
        e.innerText = `${superKey}${e.innerText}`;
    });

    if (usePuter()) {
        puter.ui.onLaunchedWithItems(async function (items) {
            gPuterFile = items[0];
            openFile(await (await gPuterFile.read()).text(), gPuterFile.name);
        });
    }

    document.getElementById("judge0-open-file-btn").addEventListener("click", openAction);
    document.getElementById("judge0-save-btn").addEventListener("click", saveAction);

    window.onmessage = function (e) {
        if (!e.data) {
            return;
        }

        if (e.data.action === "get") {
            window.top.postMessage(JSON.parse(JSON.stringify({
                event: "getResponse",
                source_code: sourceEditor.getValue(),
                language_id: getSelectedLanguageId(),
                flavor: getSelectedLanguageFlavor(),
                stdin: stdinEditor.getValue(),
                stdout: stdoutEditor.getValue(),
                compiler_options: $compilerOptions.val(),
                command_line_arguments: $commandLineArguments.val()
            })), "*");
        } else if (e.data.action === "set") {
            if (e.data.source_code) {
                sourceEditor.setValue(e.data.source_code);
            }
            if (e.data.language_id && e.data.flavor) {
                selectLanguageByFlavorAndId(e.data.language_id, e.data.flavor);
            }
            if (e.data.stdin) {
                stdinEditor.setValue(e.data.stdin);
            }
            if (e.data.stdout) {
                stdoutEditor.setValue(e.data.stdout);
            }
            if (e.data.compiler_options) {
                $compilerOptions.val(e.data.compiler_options);
            }
            if (e.data.command_line_arguments) {
                $commandLineArguments.val(e.data.command_line_arguments);
            }
            if (e.data.api_key) {
                AUTH_HEADERS["Authorization"] = `Bearer ${e.data.api_key}`;
            }
        } else if (e.data.action === "run") {
            run();
        }
    };
});

const DEFAULT_SOURCE = "\
#include <algorithm>\n\
#include <cstdint>\n\
#include <iostream>\n\
#include <limits>\n\
#include <set>\n\
#include <utility>\n\
#include <vector>\n\
\n\
using Vertex    = std::uint16_t;\n\
using Cost      = std::uint16_t;\n\
using Edge      = std::pair< Vertex, Cost >;\n\
using Graph     = std::vector< std::vector< Edge > >;\n\
using CostTable = std::vector< std::uint64_t >;\n\
\n\
constexpr auto kInfiniteCost{ std::numeric_limits< CostTable::value_type >::max() };\n\
\n\
auto dijkstra( Vertex const start, Vertex const end, Graph const & graph, CostTable & costTable )\n\
{\n\
    std::fill( costTable.begin(), costTable.end(), kInfiniteCost );\n\
    costTable[ start ] = 0;\n\
\n\
    std::set< std::pair< CostTable::value_type, Vertex > > minHeap;\n\
    minHeap.emplace( 0, start );\n\
\n\
    while ( !minHeap.empty() )\n\
    {\n\
        auto const vertexCost{ minHeap.begin()->first  };\n\
        auto const vertex    { minHeap.begin()->second };\n\
\n\
        minHeap.erase( minHeap.begin() );\n\
\n\
        if ( vertex == end )\n\
        {\n\
            break;\n\
        }\n\
\n\
        for ( auto const & neighbourEdge : graph[ vertex ] )\n\
        {\n\
            auto const & neighbour{ neighbourEdge.first };\n\
            auto const & cost{ neighbourEdge.second };\n\
\n\
            if ( costTable[ neighbour ] > vertexCost + cost )\n\
            {\n\
                minHeap.erase( { costTable[ neighbour ], neighbour } );\n\
                costTable[ neighbour ] = vertexCost + cost;\n\
                minHeap.emplace( costTable[ neighbour ], neighbour );\n\
            }\n\
        }\n\
    }\n\
\n\
    return costTable[ end ];\n\
}\n\
\n\
int main()\n\
{\n\
    constexpr std::uint16_t maxVertices{ 10000 };\n\
\n\
    Graph     graph    ( maxVertices );\n\
    CostTable costTable( maxVertices );\n\
\n\
    std::uint16_t testCases;\n\
    std::cin >> testCases;\n\
\n\
    while ( testCases-- > 0 )\n\
    {\n\
        for ( auto i{ 0 }; i < maxVertices; ++i )\n\
        {\n\
            graph[ i ].clear();\n\
        }\n\
\n\
        std::uint16_t numberOfVertices;\n\
        std::uint16_t numberOfEdges;\n\
\n\
        std::cin >> numberOfVertices >> numberOfEdges;\n\
\n\
        for ( auto i{ 0 }; i < numberOfEdges; ++i )\n\
        {\n\
            Vertex from;\n\
            Vertex to;\n\
            Cost   cost;\n\
\n\
            std::cin >> from >> to >> cost;\n\
            graph[ from ].emplace_back( to, cost );\n\
        }\n\
\n\
        Vertex start;\n\
        Vertex end;\n\
\n\
        std::cin >> start >> end;\n\
\n\
        auto const result{ dijkstra( start, end, graph, costTable ) };\n\
\n\
        if ( result == kInfiniteCost )\n\
        {\n\
            std::cout << \"NO\\n\";\n\
        }\n\
        else\n\
        {\n\
            std::cout << result << '\\n';\n\
        }\n\
    }\n\
\n\
    return 0;\n\
}\n\
";

const DEFAULT_STDIN = "\
3\n\
3 2\n\
1 2 5\n\
2 3 7\n\
1 3\n\
3 3\n\
1 2 4\n\
1 3 7\n\
2 3 1\n\
1 3\n\
3 1\n\
1 2 4\n\
1 3\n\
";

const DEFAULT_COMPILER_OPTIONS = "";
const DEFAULT_CMD_ARGUMENTS = "";
const DEFAULT_LANGUAGE_ID = 54; // C++ (GCC 9.2.0) (http://localhost:2358/languages/54)

function getEditorLanguageMode(languageName) {
    const DEFAULT_EDITOR_LANGUAGE_MODE = "plaintext";
    const LANGUAGE_NAME_TO_LANGUAGE_EDITOR_MODE = {
        "Bash": "shell",
        "C": "c",
        "C3": "c",
        "C#": "csharp",
        "C++": "cpp",
        "Clojure": "clojure",
        "F#": "fsharp",
        "Go": "go",
        "Java": "java",
        "JavaScript": "javascript",
        "Kotlin": "kotlin",
        "Objective-C": "objective-c",
        "Pascal": "pascal",
        "Perl": "perl",
        "PHP": "php",
        "Python": "python",
        "R": "r",
        "Ruby": "ruby",
        "SQL": "sql",
        "Swift": "swift",
        "TypeScript": "typescript",
        "Visual Basic": "vb"
    }

    for (let key in LANGUAGE_NAME_TO_LANGUAGE_EDITOR_MODE) {
        if (languageName.toLowerCase().startsWith(key.toLowerCase())) {
            return LANGUAGE_NAME_TO_LANGUAGE_EDITOR_MODE[key];
        }
    }
    return DEFAULT_EDITOR_LANGUAGE_MODE;
}

const EXTENSIONS_TABLE = {
    "asm": { "flavor": CE, "language_id": 45 }, // Assembly (NASM 2.14.02)
    "c": { "flavor": CE, "language_id": 50 }, // C (GCC 9.2.0)
    "cpp": { "flavor": CE, "language_id": 54 }, // C++ (GCC 9.2.0)
    "cs": { "flavor": CE, "language_id": 51 }, // C# (Mono 6.6.0.161)
    "go": { "flavor": CE, "language_id": 60 }, // Go (1.13.5)
    "java": { "flavor": CE, "language_id": 62 }, // Java (OpenJDK 13.0.1)
    "js": { "flavor": CE, "language_id": 63 }, // JavaScript (Node.js 12.14.0)
    "lua": { "flavor": CE, "language_id": 64 }, // Lua (5.3.5)
    "pas": { "flavor": CE, "language_id": 67 }, // Pascal (FPC 3.0.4)
    "php": { "flavor": CE, "language_id": 68 }, // PHP (7.4.1)
    "py": { "flavor": CE, "language_id": 71 }, // Python (3.8.1)
    "r": { "flavor": CE, "language_id": 80 }, // R (4.0.0)
    "rb": { "flavor": CE, "language_id": 72 }, // Ruby (2.7.0)
    "rs": { "flavor": CE, "language_id": 73 }, // Rust (1.40.0)
    "scala": { "flavor": CE, "language_id": 81 }, // Scala (2.13.2)
    "sh": { "flavor": CE, "language_id": 46 }, // Bash (5.0.0)
    "swift": { "flavor": CE, "language_id": 83 }, // Swift (5.2.3)
    "ts": { "flavor": CE, "language_id": 74 }, // TypeScript (3.7.4)
    "txt": { "flavor": CE, "language_id": 43 }, // Plain Text
};

function getLanguageForExtension(extension) {
    return EXTENSIONS_TABLE[extension] || { "flavor": CE, "language_id": 43 }; // Plain Text (https://ce.judge0.com/languages/43)
}
