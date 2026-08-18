(() => {
  "use strict";

  const gateData = {
    platform: {
      kicker: "PLATFORM GATE",
      title: "平台版本是否符合 v6.5 的支援條件",
      summary: "IBM 要求 Enterprise COBOL v6.5 運行於 z/OS 2.5 或更新版本。若聯邦銀行仍有環境使用 z/OS 2.3 或 2.4，整體計畫需先納入作業系統升級。",
      prerequisites: ["開發、測試、正式與 DR 環境皆位於 v6.5 支援範圍", "依預計採用的功能確認 LE APAR 與 PTF", "如規劃 COBOL／Java 互通，確認 Java SDK 或 Semeru 版本"],
      impact: ["任一必要環境不受支援，COBOL v6.5 便無法單獨導入", "各環境版本不一致，會增加建置與回歸測試的不確定性", "Java 或 Mixed AMODE 功能會帶來額外的 Runtime 前提"],
      evidence: ["涵蓋開發、測試、正式與 DR 的平台版本清單", "LE、Java SDK／Semeru 的安裝與維護等級", "適用的 Program Directory、PSP 與 IBM 支援文件"]
    },
    build: {
      kicker: "BUILD GATE",
      title: "Library 名稱相同，仍需確認實際版本與建置設定",
      summary: "v6.3 與 v6.5 使用相同的 SIGYCOMP、SIGYMAC、SIGYPROC、SIGYSAMP 名稱，無法僅從名稱辨識版本。評估時需核對 HLQ、PROC 指向、編譯資源及 Compiler Option。",
      prerequisites: ["建立與現行環境隔離的 v6.5 Library 與 Compile PROC", "確認 REGION、SYSUT1–15 與 SYSMDECK 配置", "保留 v6.3 的編譯時間、資源用量與訊息作為比較基準"],
      impact: ["PROC 或 Library 指向錯誤，可能造成不同版本混用", "編譯資源不足可能導致 RC=16 或 U4093", "Option 或預設值差異可能改變 Object、Listing 或訊息結果"],
      evidence: ["v6.3 與 v6.5 Compile PROC 的逐項差異表", "代表性程式在 v6.5 的試編譯結果", "CPU、Elapsed Time、記憶體與 Compiler Message 比較"]
    },
    source: {
      kicker: "SOURCE GATE",
      title: "先確認受影響的程式，再估算修改範圍",
      summary: "程式層級的影響主要來自保留字衝突、無效數值資料、VSAM File Status，以及少數 Compiler Option 的行為差異。透過 Source Scan 與代表性測試，可先掌握受影響的程式數量與修改需求。",
      prerequisites: ["完整的程式與 Copybook 清單", "現行 Compiler Option 及其套用範圍", "可重現正常、異常與邊界情境的測試資料"],
      impact: ["使用 FUNCTION-ID、PROTOTYPE 作為資料名或段落名的程式，可能因新保留字而無法重新編譯", "INVDATA 與 NUMPROC 組合可能改變無效數值資料的比較結果", "只有改用 VSAMOPENFS(SUCC) 時，特定成功 OPEN 狀態才會由 97 改為 00"],
      evidence: ["保留字與 Potential Reserved Word 掃描結果", "Invalid Data 與 NUMCHECK 測試結果", "VSAM、報表及介面程式的針對性回歸測試"]
    },
    runtime: {
      kicker: "RUNTIME GATE",
      title: "重新編譯之外，也需驗證呼叫鏈與 Runtime 行為",
      summary: "PDSE 與 OS/VS COBOL 限制屬於 V5 以上版本的既有基線。若聯邦銀行計畫採用 Mixed AMODE 或 Java 互通，還需確認 Runtime Option、跨模式呼叫與錯誤處理是否符合預期。",
      prerequisites: ["Load Library 型態、程式版本與動態呼叫鏈清單", "確認環境內是否仍存在 OS/VS COBOL Module", "如採用 Mixed AMODE，規劃並驗證 IGZOPTS 設定"],
      impact: ["未被盤點的舊 Module 可能到實際執行時才出現問題", "AMODE 31／64 之間的參數、儲存體與錯誤處理需重新驗證", "將 COBOL-specific Option 放錯 CEEOPTS 或 IGZOPTS 會改變執行結果"],
      evidence: ["關鍵 Online 與 Batch 路徑的 Dynamic Call Report", "代表性作業的 Runtime Smoke Test", "AMODE、Java 與異常路徑測試結果"]
    },
    evidence: {
      kicker: "EVIDENCE GATE",
      title: "以功能、效能與回復測試支持升級決策",
      summary: "除重新編譯外，評估還應涵蓋 Online、Batch、系統介面與營運結果，並確認必要時可在可接受的時間內回復至 v6.3。",
      prerequisites: ["測試案例、資料、負責人與明確通過條件", "可並行比較的 v6.3 Baseline 與 v6.5 Target", "正式切換步驟、監控方式與 Fallback 計畫"],
      impact: ["測試覆蓋不足會將相容性問題延後到正式環境暴露", "ARCH、TUNE 或其他 Option 可能影響 CPU 與 Elapsed Time", "未實際演練 Fallback，便無法確認營運風險是否可控"],
      evidence: ["Online、Batch、DB2、CICS、MQ 與 VSAM 的回歸結果", "CPU、Elapsed Time、輸出資料與訊息差異", "Fallback 演練結果、所需時間與成功條件"]
    }
  };

  const compilerTopics = [
    {
      id: "5.1",
      title: "ZONEDATA / INVDATA",
      headline: "先定義無效數值資料的處理方式，再確認相容性",
      tag: "必要盤點",
      statusClass: "status--gate",
      v63: "若已套用 PH37328 等相關 Service PTF，v6.3 即可使用 INVDATA。ZONEDATA 已列為 Deprecated，但仍保留供既有設定相容使用；未套用相關 PTF 的環境可能仍以 ZONEDATA 為主。",
      v65: "v6.5 延續 INVDATA，並提供較細緻的無效數值資料控制。ZONEDATA 仍保留供相容使用，但不建議用於新的編譯設定。",
      delta: "這項差異取決於聯邦銀行目前的 PTF 與 Compiler Option。確認現況後，才能判斷只需轉換設定，或還需要驗證程式行為。",
      developer: "INVDATA 可分別控制 Invalid Digit、Sign Code 與 Zone Bit 的處理方式，協助開發人員區分資料品質問題與版本差異，並建立一致的處理規則。",
      check: "盤點現行 ZONEDATA、NUMPROC 設定及無效數值資料的實際使用情境。CLEANSIGN 與 NOCLEANSIGN 會影響執行結果，不能僅依對照表直接套用。",
      example: "ZONEDATA(PFD)   → NOINVDATA\nZONEDATA(NOPFD) → INVDATA\nZONEDATA(MIG)   → INVDATA(\n  FORCENUMCMP,NOCLEANSIGN)",
      note: "建議以具 Invalid Digit、Sign Code 與 Zone Bit 的測試資料，比較 v6.3 與 v6.5 結果；最終設定須依 Migration Guide、適用 APAR 與聯邦銀行現況確認。"
    },
    {
      id: "5.2",
      title: "RULES",
      headline: "在編譯階段提示常見的程式結構問題",
      tag: "品質強化",
      statusClass: "status--action",
      v63: "套用現行 Service PTF 後，v6.3 已可使用 OMITODOMIN、UNREF 與 LAXREDEF 等檢查；聯邦銀行目前是否具備這些能力，取決於實際維護等級。",
      v65: "v6.5 延續既有檢查；自 v6.4 起，多次指定 RULES 時會累加各項設定。PH70878 另為 v6.5 加入 LAXINDEX／NOLAXINDEX。",
      delta: "需注意的變化是 RULES 的累加方式，以及新增的 Index 使用檢查；RULES 本身並非到 v6.5 才提供。",
      developer: "RULES 可協助找出未參照 Data Item、OCCURS DEPENDING ON 未指定最小次數，以及較小 Data Item 進行 REDEFINES 等情況，為 Code Review 建立一致的靜態檢查基準。",
      check: "自 v6.4 起，多個 RULES 子選項會累加生效。若提高檢查嚴格度，既有程式可能產生較多 Warning，因此應先定義哪些訊息必須修正、哪些可列入技術債。",
      example: "RULES(NOOMITODOMIN)\nRULES(NOLAXREDEF)\nRULES(NOUNREFSOURCE)\nRULES(NOLAXINDEX) /* PH70878 */",
      note: "先選取不同年代與類型的代表性程式試編譯，建立 Warning 基線，再決定正式採用的規則與處理門檻。"
    },
    {
      id: "5.3",
      title: "SOURCE",
      headline: "讓 Source Listing 更容易對照、除錯與留存",
      tag: "設定確認",
      statusClass: "status--verify",
      v63: "套用相關 Service PTF 後，v6.3 已支援 SOURCE(DEC) 與 SOURCE(HEX)，預設為 SOURCE(DEC)。",
      v65: "核心功能與限制相同：SOURCE(HEX) 仍不可與 NUMBER、SEQUENCE 同時使用，Runtime 訊息仍以十進位行號為主。",
      delta: "通常沒有版本行為差異；評估重點是聯邦銀行目前的 v6.3 PTF、Listing 格式與既有解析工具。",
      developer: "SOURCE Listing 會呈現 PROCESS 與 COPY 展開後的程式內容，方便開發人員將 Compiler Message 對回實際編譯來源；DEC／HEX 行號則可配合既有除錯與報表工具。",
      check: "SOURCE(HEX) 不可與 NUMBER、SEQUENCE 同時指定。若聯邦銀行已有工具解析 Listing，也要確認工具是否依賴既有行號格式。",
      example: "SOURCE(DEC)  /* default */\nSOURCE(HEX)  /* hex line id */\nNOSOURCE     /* suppress listing */",
      note: "以同一支含多層 Copybook 的程式產生 v6.3、v6.5 Listing，確認行號、訊息定位與既有解析工具皆可正常使用。"
    },
    {
      id: "5.4",
      title: "CURRENCY",
      headline: "確保貨幣符號在不同編譯環境下維持一致",
      tag: "條件式",
      statusClass: "status--conditional",
      v63: "CURRENCY 早已存在，預設為 NOCURRENCY；未指定 CURRENCY SIGN 時，以 $ 作為預設貨幣符號。自 v6.3 起，單字元參數不可使用 U 或 u。",
      v65: "v6.5 的用途、預設值與 U／u 限制均與 v6.3 相同。若程式需處理多種貨幣，應使用 SPECIAL-NAMES 的 CURRENCY SIGN 與 WITH PICTURE SYMBOL。",
      delta: "一般使用情境沒有版本差異；若聯邦銀行使用自訂貨幣符號或特定編譯設定，才需要進一步驗證。",
      developer: "對採用非預設或多字元貨幣符號的報表與格式化程式，CURRENCY 可固定編譯規則，避免同一份 Source 在不同環境產生不同結果。",
      check: "確認程式或 Copybook 是否使用非預設、多字元貨幣符號；若未使用，本項通常不會形成升級工作。",
      example: "CURRENCY('€')\n/* 多種／多字元貨幣：使用\n   CURRENCY SIGN ... WITH PICTURE SYMBOL */",
      note: "比對 v6.3 與 v6.5 的 CURRENCY 設定，並用實際報表驗證符號、欄位長度與對齊結果。"
    },
    {
      id: "5.5",
      title: "VSAMOPENFS",
      headline: "確認成功的 VSAM OPEN 應回傳 97 還是 00",
      tag: "行為風險",
      statusClass: "status--gate",
      v63: "VSAMOPENFS 自 Enterprise COBOL 6.1 即已提供；v6.3 預設 COMPAT，成功完成檔案完整性驗證時回傳 97。",
      v65: "預設仍為 COMPAT；只有明確改用 SUCC 時，該成功情境才回傳 00。",
      delta: "單純升級不會將 97 改為 00。只有同時改用 SUCC，或不同 PROC 採用不同設定時，程式判斷結果才可能受到影響。",
      developer: "VSAMOPENFS(SUCC) 讓成功的 OPEN 可依一般 0x 規則處理；COMPAT 則維持 File Status 97。選擇明確後，程式的成功判斷可以保持一致。",
      check: "搜尋所有明確判斷 File Status 97，或僅檢查第一碼是否為 0 的程式。若 Option 改變而程式未同步調整，成功的 OPEN 可能被誤判為異常。",
      example: "VSAMOPENFS(COMPAT) /* success → 97 */\nVSAMOPENFS(SUCC)   /* success → 00 */",
      note: "至少驗證一般成功 OPEN、完成 Verified File Integrity Check 的成功 OPEN，以及 OPEN 失敗三種情境。"
    },
    {
      id: "5.6",
      title: "ARCH",
      headline: "設定程式可使用的 IBM Z 指令集層級",
      tag: "環境關卡",
      statusClass: "status--gate",
      v63: "v6.3 原始版本最高支援 ARCH(13)，預設 ARCH(8)；實際可用層級仍須依聯邦銀行已套用的 Service PTF 確認。",
      v65: "支援 ARCH(11) 至 ARCH(15)，預設 ARCH(11)；ARCH(10) 已不再接受，ARCH(15) 對應 IBM z17。",
      delta: "若目前沿用 v6.3 預設值或仍指定 ARCH(10)，升級後可能改變目標指令集，或因設定不受支援而無法編譯。正式與 DR 環境的硬體層級都需納入確認。",
      developer: "提高 ARCH 可讓 Compiler 使用目標處理器的新指令，對 Decimal、Binary 與 NUMCHECK 等工作負載可能帶來效能改善。",
      check: "ARCH 必須以所有可能執行環境中的最低硬體層級為上限，並涵蓋 DR。若程式使用實際處理器不支援的指令，執行時可能發生 Abend。",
      example: "ARCH(11) /* z13 */\nARCH(14) /* z16 */\nARCH(15) /* z17 */",
      note: "先以正式與 DR 環境的最低層級建立安全基線，再用代表性 Batch 比較 CPU 與 Elapsed Time。"
    },
    {
      id: "5.7",
      title: "TUNE",
      headline: "在 ARCH 相容範圍內，針對主要執行平台最佳化",
      tag: "設定確認",
      statusClass: "status--verify",
      v63: "TUNE 是 v6.3 透過 Service PTF 新增的 Option，可用層級最高至當時支援的硬體；若聯邦銀行尚未套用對應 PTF，現行環境可能沒有此 Option。",
      v65: "支援較新的 TUNE 層級並新增 TUNE(15)；TUNE(8)、TUNE(9) 已於 v6.4 移除，TUNE(10) 則於 v6.5 移除。未指定 ARCH 時，ARCH 與 TUNE 預設皆為 11。",
      delta: "既有 PROC 若使用 TUNE(8)、TUNE(9) 或 TUNE(10)，升級前需調整設定。TUNE 可高於 ARCH，使正式環境採用較新的最佳化方式，同時維持較舊 DR 硬體的指令相容性。",
      developer: "ARCH 決定程式可在哪些處理器執行，TUNE 則決定主要針對哪一代處理器最佳化。分開設定後，可在相容性與效能之間取得較精確的平衡。",
      check: "v6.5 不再接受 TUNE(8)、TUNE(9) 與 TUNE(10)，並新增 TUNE(15)。若既有 PROC 仍帶入被移除的值，必須在試編譯前調整。",
      example: "ARCH(14),TUNE(14)\n/* no ARCH → ARCH(11),TUNE(11) */",
      note: "對高 CPU 或長時間 Batch 比較不同 TUNE 組合，使用實測結果決定設定，不以編譯成功作為唯一判準。"
    },
    {
      id: "5.8",
      title: "SMARTBIN",
      headline: "提供 ABO 後續最佳化所需的 Binary Metadata",
      tag: "可選價值",
      statusClass: "status--opportunity",
      v63: "沒有 SMARTBIN Option；ABO 仍可最佳化部分 v6.3 Module，不需要 SMARTBIN Metadata。",
      v65: "LP(32) 預設為 SMARTBIN(NONAMES)；可選 NAMES 增加使用者 Symbol Name。LP(64) 不支援 SMARTBIN。這項 Metadata 不會改變 COBOL 算術結果或 Runtime 行為。",
      delta: "v6.5 會預設產生 ABO 所需的額外 Metadata，可能增加編譯時間與 Load Module 磁碟空間；IBM 文件指出磁碟大小約可能增為原 Binary 的 2 至 3 倍，但不增加執行時載入記憶體。",
      developer: "以 SMARTBIN 編譯的 LP(32) Module 會帶入 ABO 2.2 可使用的 Metadata。未來若要優化穩定、少變更的 Module，可減少重新處理 Source 的需求。",
      check: "LP(32) 時預設啟用 SMARTBIN，LP(64) 不支援。ABO 為另行授權產品，是否採用及效益需獨立評估。",
      example: "LP(32),SMARTBIN(NONAMES) /* default */\nLP(32),SMARTBIN(NAMES)   /* ABO 2.3+ */\nLP(32),NOSMARTBIN        /* no metadata */\nLP(64) /* SMARTBIN not supported */",
      note: "先依 CPU 用量與程式變更頻率分類：持續開發程式以 v6.5 重新編譯，穩定且高 CPU 的 Module 再評估 ABO PoC。"
    },
    {
      id: "5.9",
      title: "JAVAIOP",
      headline: "將 COBOL／Java Stub 與 64-bit 互通納入標準建置流程",
      tag: "條件式",
      statusClass: "status--conditional",
      v63: "沒有 JAVAIOP，也沒有 Non-OO COBOL／Java 的 JAVA-CALLABLE、JAVA-SHAREABLE 與強化 CALL 流程。",
      v65: "v6.5 延續自 v6.4 提供的 JAVAIOP 與 Non-OO Java 互通能力，並調整 cjbuild 的 DLL 命名：輸出至 Dataset 時不再自動加上 LIB 前綴。",
      delta: "只有要導入新 Java 互通方式的程式才受影響；若採用，除了 Compiler Option，也要調整 Stub、Link JCL 與 DLL 命名流程。",
      developer: "JAVAIOP 可由 Compiler 統一控制 Stub 輸出位置、JVM 初始化參數與 64-bit Java 互通需求，減少人工維護橋接程式與建置參數。",
      check: "預設為 NOJAVAIOP。只有規劃 COBOL／Java 互通的程式需要啟用，並須同步確認 Java SDK／Semeru、LE 與部署路徑。",
      example: "JAVAIOP(\n  OUTPATH('/u/ub/stubs'),\n  JAVA64)",
      note: "以一支雙向呼叫的代表性程式驗證 Stub 產生、DLL 建置、型別轉換及部署路徑，再納入標準 Build Script。"
    },
    {
      id: "5.10",
      title: "CONDCOMP",
      headline: "明確控制條件式編譯內容在 Listing 中的呈現方式",
      tag: "可用性",
      statusClass: "status--opportunity",
      v63: "套用 PH49504／對應 Service PTF 後，v6.3 已可使用 CONDCOMP；預設為 NOSKIPSRC。",
      v65: "NOSKIPSRC／SKIPSRC 的核心行為延續，並非 v6.5 才新增。",
      delta: "兩版的核心行為通常相同。評估時應確認目前的 v6.3 是否已套用相關 PTF，以及 Listing／MDECK 工具所需的輸出格式。",
      developer: "開發人員可選擇將未納入編譯的分支保留為 Comment，或從 Listing 省略，使除錯、Code Review 與稽核輸出符合實際需要。",
      check: "預設為 NOSKIPSRC。若改用 SKIPSRC，依賴完整條件分支的檢視流程或 Listing 解析工具可能失去必要資訊。",
      example: "CONDCOMP(NOSKIPSRC) /* false → comments */\nCONDCOMP(SKIPSRC)   /* false → omitted */",
      note: "用同一支含多層條件式編譯的程式比較兩種 Listing，確認人工檢視、稽核與解析工具皆符合預期。"
    },
    {
      id: "5.11",
      title: "新增保留字",
      headline: "在大量重新編譯前，先排除識別字衝突",
      tag: "需掃描",
      statusClass: "status--action",
      v63: "預設字表中，FUNCTION-ID、PROTOTYPE 是 Potential Reserved Words；TYPE 已是 Reserved；TYPEDEF 也已列為 Potential Reserved Word。",
      v65: "FUNCTION-ID 與 PROTOTYPE 已成為 Reserved Words；TYPE 仍是 Reserved；TYPEDEF 仍列為 Potential Reserved Word，但已用於定義 User-defined Type。FUNCTION-ID 用來命名 User-defined Function；IS PROTOTYPE 則宣告只描述介面、不產生 Object Code 的 Function Prototype。",
      delta: "依 IBM 兩版預設字表比對，v6.3 升至目前 v6.5 時，直接名稱衝突的重點為 FUNCTION-ID 與 PROTOTYPE；其中 FUNCTION-ID 自 v6.4 起列為 Reserved。",
      developer: "FUNCTION-ID 用於定義與命名可重用函數；PROTOTYPE 讓編譯器預先取得參數、回傳型態與連結方式，以檢查呼叫是否相符。即使不採用這項功能，既有程式若使用相同名稱，重新編譯前仍需調整。",
      check: "應以聯邦銀行實際使用的 WORD Option／保留字表為準，至少掃描 FUNCTION-ID 與 PROTOTYPE；TYPE、TYPEDEF 及 POINTER-24／31／64 的既有使用也建議一併盤點。",
      example: "v6.3 → v6.5 新增衝突：\n  FUNCTION-ID, PROTOTYPE\n\nv6.3 已 Reserved：TYPE\nv6.3／v6.5 均為 Potential：\n  TYPEDEF, POINTER-24/31/64",
      note: "掃描 Program、Copybook、Data Name 與 Paragraph Name，並輸出程式數、命中位置、修正責任人與預計完成時間。"
    }
  ];

  const featureTopics = [
    {
      id: "9.1",
      title: "COBOL／Java 互通強化",
      headline: "支援 Non-OO COBOL 與 Java 的雙向呼叫",
      tag: "現代化",
      statusClass: "status--opportunity",
      developer: ">>JAVA-CALLABLE 可讓 Java 呼叫 COBOL，COBOL CALL 可呼叫 Java Static Method，>>JAVA-SHAREABLE 則可共享 Working-storage。Stub 與型別轉換由 Compiler 協助產生，可減少自行維護介接程式的工作。",
      check: "此能力適合讓 Java 服務重用既有 COBOL 業務邏輯，或讓 COBOL 使用既有 Java 元件。導入時需確認參數型別、錯誤傳遞、JVM 生命週期與部署方式。",
      example: ">>JAVA-CALLABLE\nCALL 'Java.com.ub.Rate.calc'\n  USING BY VALUE WS-AMOUNT",
      note: "建議先選一個介面單純、可獨立測試的業務功能，驗證雙向呼叫、型別轉換、例外處理與部署流程。"
    },
    {
      id: "9.2",
      title: "AMODE 31 COBOL ↔ 64-bit Java",
      headline: "讓既有 31-bit COBOL 與 64-bit Java 互通",
      tag: "條件式",
      statusClass: "status--conditional",
      developer: "以 LP(32) 編譯的 COBOL 程式可與 64-bit Java 應用互通，因此既有程式可維持 AMODE 31；跨模式橋接由 Compiler 與 cjbuild 建立。",
      check: "適合 COBOL 核心邏輯穩定、但新整合層採用 64-bit JVM 的情境。仍需確認 JAVAIOP、cjbuild 參數，以及跨 Enclave 的資源與錯誤處理。",
      example: "JAVAIOP(...,JAVA64)\ncjbuild --mode MIX_31_64",
      note: "以實際參數型別建立一組成功與一組異常案例，驗證 Stub DLL 建置、載入及跨 Enclave 的錯誤回傳。"
    },
    {
      id: "9.3",
      title: "Java 互通先決條件",
      headline: "採用 Java 互通前，先建立一致的 SDK、Semeru 與 LE 基線",
      tag: "關鍵關卡",
      statusClass: "status--gate",
      developer: "開發、測試與正式環境採用一致的 Java 與 LE 維護等級，可降低 Runtime 或 Stub 載入條件不同所造成的部署問題。",
      check: "IBM 官方先決條件列出 IBM SDK for z/OS Java 8.0.6.36，或 IBM Semeru Runtime Certified Edition for z/OS 11.0.14.1 以上；跨 AMODE 支援亦涉及 LE APAR PH28966 與對應 PTF。",
      example: "Java / Semeru inventory\nLE APAR / PTF inventory\nz/OS release matrix\nStub smoke test",
      note: "先完成各環境版本清單與 Stub Smoke Test；正式採用版本仍須以決策當時的 IBM 支援文件及聯邦銀行環境為準。"
    },
    {
      id: "9.4",
      title: "AMODE 31 ↔ AMODE 64 COBOL",
      headline: "透過動態呼叫分階段導入 64-bit COBOL",
      tag: "漸進現代化",
      statusClass: "status--opportunity",
      developer: "AMODE 31 與 AMODE 64 COBOL 可透過 Dynamic Call 共存。開發團隊可只將需要較大 Working-storage、64-bit 子系統或其他語言整合的程式移至 AMODE 64。",
      check: "需確認 COBOL Runtime 與 LE 支援條件。AMODE 64 的 COBOL-specific Runtime Option 應透過 IGZOPTS 提供，不應放在 CEEOPTS。",
      example: "//IGZOPTS DD *\n  AMODE3164\n/*",
      note: "選取一條真實的 31／64-bit Call Chain，驗證參數傳遞、Storage Ownership、Cancel 行為與異常回復。"
    },
    {
      id: "9.5",
      title: "User-defined Functions",
      headline: "將重複計算封裝為有明確介面的可重用函數",
      tag: "程式品質",
      statusClass: "status--opportunity",
      developer: "自訂函數可像 Intrinsic Function 一樣使用，並支援 Argument Conformance Check 與遞迴。相較於在多支程式複製 Paragraph，共用計算會有更清楚的輸入、輸出與責任邊界。",
      check: "可在 REPOSITORY 宣告函數名稱以省略 FUNCTION Keyword；宣告 User-defined Function 時不可使用 INTRINSIC Keyword。",
      example: "FUNCTION-ID. CALC-FEE.\n...\nCOMPUTE WS-FEE =\n  FUNCTION CALC-FEE(WS-AMOUNT)",
      note: "優先選擇規則穩定、跨程式重複且輸入輸出清楚的計算，建立單元測試後再逐步取代重複邏輯。"
    },
    {
      id: "9.6",
      title: "UTF-8 與 JSON 強化",
      headline: "減少 UTF-8 與 JSON 介面中的人工轉碼與暫存欄位",
      tag: "API 友善",
      statusClass: "status--opportunity",
      developer: "PIC U 可直接用於 STRING、UNSTRING、JSON GENERATE 與 JSON PARSE，JSON ENCODING 也能明確指定文件編碼。開發人員可減少為跨平台交換而撰寫的中介轉換程式。",
      check: "既有 EBCDIC／Unicode 轉換、固定長度欄位、動態長度欄位及 HIGH-VALUE 比較都需重新驗證。",
      example: "01 WS-NAME PIC U(40).\nJSON GENERATE WS-JSON\n  FROM WS-RECORD\n  ENCODING ...",
      note: "以中文姓名、罕見字元、空值、最大長度及不同 JSON Encoding 建立測試資料，並逐 Byte 比較交換結果。"
    },
    {
      id: "9.7",
      title: "PERFORM UNTIL EXIT",
      headline: "讓迴圈的離開條件直接呈現在處理流程中",
      tag: "可讀性",
      statusClass: "status--opportunity",
      developer: "對需要在 EOF、錯誤或特定業務條件下離開的迴圈，可直接在相應位置使用 EXIT PERFORM，避免額外維護僅供控制流程使用的旗標。",
      check: "每一條可能執行路徑都必須有可到達的離開點，否則可能形成 Infinite Loop。Code Review 應明確檢查退出條件是否完整。",
      example: "PERFORM UNTIL EXIT\n  READ INPUT-FILE\n    AT END EXIT PERFORM\n  END-READ\n  PERFORM PROCESS-RECORD\nEND-PERFORM",
      note: "至少覆蓋正常完成、EOF、錯誤與提前終止四種路徑，確認每條路徑都能在預期位置離開迴圈。"
    },
    {
      id: "9.8",
      title: "Dynamic Call Runtime Report",
      headline: "用執行證據掌握實際載入的程式與編譯版本",
      tag: "可觀測性",
      statusClass: "status--opportunity",
      developer: "IGZPROUT 報告會列出動態呼叫的程式、Compiler Version、Compilation Date／Time 與被 Cancel 的程式，可用來確認實際 Call Chain 及是否仍混用不同版本的 Module。",
      check: "報告只顯示由 COBOL V5 以上編譯的程式；若輸出至 Dataset，需符合 DSORG=PS、RECFM=FB、LRECL 78–80。",
      example: "//IGZPROUT DD SYSOUT=*",
      note: "在代表性 Online 交易與 Batch Job 加入 IGZPROUT，將報告與 Source／Load Module Inventory 交叉比對。"
    },
    {
      id: "9.9",
      title: "z/OS 支援版本",
      headline: "z/OS 版本是 COBOL v6.5 能否導入的必要條件",
      tag: "關鍵關卡",
      statusClass: "status--gate",
      developer: "在一致且受支援的平台版本上建置與測試，可降低環境差異造成的問題，並使開發、測試、正式與 DR 的驗證結果具有可比性。",
      check: "IBM 官方先決條件為 z/OS 2.5 或更新版本。任一必要環境仍為 z/OS 2.3、2.4 時，應先將 z/OS 升級列為前置工作。",
      example: "DEV  : z/OS ?\nTEST : z/OS ?\nPROD : z/OS ?\nDR   : z/OS ?",
      note: "由系統團隊逐一確認開發、測試、正式與 DR；正式決策前再依當期 IBM 文件核對支援矩陣。"
    },
    {
      id: "9.10",
      title: "ABO 整合",
      headline: "針對穩定 Module 評估 Binary 最佳化",
      tag: "效能選項",
      statusClass: "status--opportunity",
      developer: "對多年穩定且短期不修改的 Module，可評估由 ABO 直接最佳化 Binary；仍持續維護的程式，則以最新 Enterprise COBOL Compiler 重新編譯較合適。",
      check: "ABO 為另行授權產品；與 v6.5 編譯產物整合時需確認 SMARTBIN 條件。任何效能收益都必須同時通過功能回歸驗證。",
      example: "Active source → COBOL v6.5 compile\nStable module → ABO candidate\nLP(64) → check SMARTBIN limits",
      note: "先以高 CPU、低變更率且具穩定 Baseline 的 Module 進行 PoC，比較 CPU、Elapsed Time 與輸出結果。"
    },
    {
      id: "9.11",
      title: "z/OS UNIX cob2 -M",
      headline: "將 Copybook 相依關係納入自動化與增量建置",
      tag: "DevOps",
      statusClass: "status--opportunity",
      developer: "cob2 -M 可產生 Make Dependency File，列出程式引用的 z/OS UNIX Copybook。Build Tool 因此能辨識 Copybook 變更影響哪些程式，降低漏編譯與不必要的全量建置。",
      check: "此功能只涵蓋位於 z/OS UNIX File System 的 Copybook；需確認現行 Source Layout、命名規則與 Build Tool 是否能使用 file.u。",
      example: "cob2 -M program.cbl\n# output: program.u",
      note: "修改一個共用 Copybook，確認 Dependency File 列出完整引用關係，且 Build 僅重新編譯引用該 Copybook 的程式。"
    },
    {
      id: "9.12",
      title: "Compiler Message 變更",
      headline: "讓建置流程正確辨識 v6.5 新增與變更的訊息",
      tag: "需納管",
      statusClass: "status--action",
      developer: "v6.5 對 FASTLINK Offset、保留 Register、0 的次方、SCEERUN、NULL Pointer 與 NUMCHECK(BIN) 提供更明確的訊息，有助於開發人員從編譯結果快速定位原因。",
      check: "Build Log Parser、Severity Gate、告警規則與處理手冊都需納入新訊息，避免 Warning 或 Error 因工具尚未識別而被忽略。",
      example: "IGYCB7035-S  FASTLINK offset\nIGYCB7305-U  add SCEERUN\nIGYCB7319-S  NULL pointer\nIGYCB7314-E  NUMCHECK(BIN)",
      note: "刻意產生數個代表性訊息，確認 Pipeline 能正確擷取代碼、判斷 Severity、阻擋建置並導向對應處理方式。"
    }
  ];

  const body = document.body;
  const sidebar = document.querySelector("#sidebar");
  const menuToggle = document.querySelector("#menu-toggle");
  const focusToggle = document.querySelector("#focus-toggle");
  const expandToggle = document.querySelector("#expand-toggle");
  const progressBar = document.querySelector("#reading-progress-bar");
  const navLinks = Array.from(document.querySelectorAll(".nav-link"));

  function setPressed(button, pressed) {
    if (button) button.setAttribute("aria-pressed", String(pressed));
  }

  function closeMenu() {
    if (sidebar) sidebar.classList.remove("open");
    if (menuToggle) menuToggle.setAttribute("aria-expanded", "false");
  }

  function createText(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    node.textContent = text;
    return node;
  }

  function createTopic(topic, index, feature) {
    const details = document.createElement("details");
    details.className = "topic-brief" + (feature ? " topic-brief--feature" : "");
    if (index === 0) details.open = true;

    const summary = document.createElement("summary");
    summary.appendChild(createText("span", "topic-no", topic.id));

    const title = document.createElement("span");
    title.className = "topic-title";
    title.appendChild(createText("b", "", topic.title));
    title.appendChild(createText("em", "", topic.headline));
    summary.appendChild(title);

    summary.appendChild(createText("span", "status " + topic.statusClass, topic.tag));
    details.appendChild(summary);

    if (!feature && topic.v63) {
      const comparison = document.createElement("div");
      comparison.className = "topic-compare";

      const current = document.createElement("article");
      current.className = "topic-compare__current";
      current.appendChild(createText("span", "topic-compare__label", "CURRENT · v6.3"));
      current.appendChild(createText("h3", "", "聯邦銀行目前的狀態"));
      current.appendChild(createText("p", "", topic.v63));

      const target = document.createElement("article");
      target.className = "topic-compare__target";
      target.appendChild(createText("span", "topic-compare__label", "TARGET · v6.5"));
      target.appendChild(createText("h3", "", "v6.5 的設定與行為"));
      target.appendChild(createText("p", "", topic.v65));

      const delta = document.createElement("article");
      delta.className = "topic-compare__delta";
      delta.appendChild(createText("span", "topic-compare__label", "DELTA · ASSESSMENT"));
      delta.appendChild(createText("h3", "", "版本差異與評估重點"));
      delta.appendChild(createText("p", "", topic.delta));

      comparison.append(current, target, delta);
      details.appendChild(comparison);
    }

    const bodyNode = document.createElement("div");
    bodyNode.className = "topic-body";

    const help = document.createElement("div");
    help.appendChild(createText("h3", "", "對開發工作的實際幫助"));
    help.appendChild(createText("p", "", topic.developer));

    const check = document.createElement("div");
    check.appendChild(createText("h3", "", "評估與導入時需確認"));
    check.appendChild(createText("p", "", topic.check));

    const example = document.createElement("div");
    example.className = "example";
    example.appendChild(createText("h3", "", feature ? "設定或使用範例" : "設定與驗證範例"));
    const pre = document.createElement("pre");
    const code = document.createElement("code");
    code.textContent = topic.example;
    pre.appendChild(code);
    example.appendChild(pre);
    example.appendChild(createText("p", "", topic.note));

    bodyNode.append(help, check, example);
    details.appendChild(bodyNode);
    return details;
  }

  function renderTopics(targetId, topics, feature) {
    const target = document.querySelector(targetId);
    if (!target) return;
    const fragment = document.createDocumentFragment();
    topics.forEach((topic, index) => fragment.appendChild(createTopic(topic, index, feature)));
    target.appendChild(fragment);
  }

  renderTopics("#compiler-list", compilerTopics, false);
  renderTopics("#feature-list", featureTopics, true);

  const gateTabs = Array.from(document.querySelectorAll(".gate-tab"));
  const gateKicker = document.querySelector("#gate-kicker");
  const gateTitle = document.querySelector("#gate-title");
  const gateSummary = document.querySelector("#gate-summary");
  const gatePrerequisites = document.querySelector("#gate-prerequisites");
  const gateImpact = document.querySelector("#gate-impact");
  const gateEvidence = document.querySelector("#gate-evidence");

  function fillList(target, items) {
    target.replaceChildren();
    items.forEach((item) => target.appendChild(createText("li", "", item)));
  }

  function renderGate(name) {
    const data = gateData[name];
    if (!data) return;
    gateKicker.textContent = data.kicker;
    gateTitle.textContent = data.title;
    gateSummary.textContent = data.summary;
    fillList(gatePrerequisites, data.prerequisites);
    fillList(gateImpact, data.impact);
    fillList(gateEvidence, data.evidence);
    gateTabs.forEach((tab) => {
      const selected = tab.dataset.gate === name;
      tab.classList.toggle("active", selected);
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
    });
  }

  gateTabs.forEach((tab, index) => {
    tab.addEventListener("click", () => renderGate(tab.dataset.gate));
    tab.addEventListener("keydown", (event) => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      let next = index;
      if (event.key === "ArrowRight") next = (index + 1) % gateTabs.length;
      if (event.key === "ArrowLeft") next = (index - 1 + gateTabs.length) % gateTabs.length;
      if (event.key === "Home") next = 0;
      if (event.key === "End") next = gateTabs.length - 1;
      gateTabs[next].focus();
      renderGate(gateTabs[next].dataset.gate);
    });
  });
  renderGate("platform");

  function setDetails(group, open) {
    document.querySelectorAll('[data-topic-group="' + group + '"] details').forEach((item) => {
      item.open = open;
    });
  }

  document.querySelectorAll("[data-expand-group]").forEach((button) => {
    button.addEventListener("click", () => {
      const group = button.dataset.expandGroup;
      const details = Array.from(document.querySelectorAll('[data-topic-group="' + group + '"] details'));
      const shouldOpen = details.some((item) => !item.open);
      setDetails(group, shouldOpen);
      button.textContent = shouldOpen ? "收合本章全部項目" : "展開本章全部項目";
    });
  });

  expandToggle.addEventListener("click", () => {
    const all = Array.from(document.querySelectorAll(".topic-brief"));
    const shouldOpen = all.some((item) => !item.open);
    all.forEach((item) => { item.open = shouldOpen; });
    setPressed(expandToggle, shouldOpen);
    expandToggle.querySelector(".button-label").textContent = shouldOpen ? "收合技術項目" : "展開技術項目";
  });

  focusToggle.addEventListener("click", () => {
    const enabled = body.classList.toggle("focus-mode");
    setPressed(focusToggle, enabled);
    closeMenu();
  });

  menuToggle.addEventListener("click", () => {
    const open = sidebar.classList.toggle("open");
    menuToggle.setAttribute("aria-expanded", String(open));
  });

  navLinks.forEach((link) => link.addEventListener("click", closeMenu));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeMenu();
  });

  function updateProgress() {
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    const ratio = scrollable > 0 ? window.scrollY / scrollable : 0;
    progressBar.style.width = Math.min(100, Math.max(0, ratio * 100)) + "%";
  }
  window.addEventListener("scroll", updateProgress, { passive: true });
  updateProgress();

  const sections = Array.from(document.querySelectorAll("[data-section]"));
  if ("IntersectionObserver" in window) {
    const navObserver = new IntersectionObserver((entries) => {
      const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (!visible) return;
      navLinks.forEach((link) => link.classList.toggle("active", link.getAttribute("href") === "#" + visible.target.id));
    }, { rootMargin: "-18% 0px -62% 0px", threshold: [0, .1, .35] });
    sections.forEach((section) => navObserver.observe(section));

    const revealTargets = document.querySelectorAll(".thesis-grid, .gate-panel, .value-flow, .topic-toolbar, .strategy-thesis, .strategy-decision, .upgrade-plan, .phase-switch, .test-band, .decision-checklist");
    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      });
    }, { threshold: .12 });
    revealTargets.forEach((target) => {
      target.classList.add("reveal");
      revealObserver.observe(target);
    });
  }

  const checks = Array.from(document.querySelectorAll(".decision-checklist input"));
  const checkBar = document.querySelector("#check-progress-bar");
  const checkText = document.querySelector("#check-progress-text");

  function updateChecks() {
    const complete = checks.filter((input) => input.checked).length;
    checkBar.style.transform = "scaleX(" + (complete / checks.length) + ")";
    checkText.textContent = complete + " / " + checks.length + " 項決策前提已確認";
  }
  checks.forEach((input) => input.addEventListener("change", updateChecks));
  updateChecks();
})();
