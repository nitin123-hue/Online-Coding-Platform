import Editor, { loader } from "@monaco-editor/react";
import * as monaco from "monaco-editor/esm/vs/editor/editor.api";
import Worker from "monaco-editor/esm/vs/editor/editor.worker?worker";
import "monaco-editor/esm/vs/basic-languages/javascript/javascript.contribution";
import "monaco-editor/esm/vs/basic-languages/python/python.contribution";
import "monaco-editor/esm/vs/basic-languages/cpp/cpp.contribution";
import "monaco-editor/esm/vs/basic-languages/java/java.contribution";
Object.assign(self, { MonacoEnvironment: { getWorker: () => new Worker() } });
loader.config({ monaco });
export default function Workspace({
  lang,
  code,
  change,
}: {
  lang: string;
  code: string;
  change: (s: string) => void;
}) {
  return (
    <Editor
      height="400px"
      theme="vs-dark"
      language={lang}
      value={code}
      onChange={(value) => change(value ?? "")}
      options={{
        fontSize: 14,
        lineHeight: 23,
        padding: { top: 18 },
        minimap: { enabled: false },
        scrollBeyondLastLine: false,
        automaticLayout: true,
        wordWrap: "on",
        tabSize: 4,
        lineNumbersMinChars: 3,
      }}
    />
  );
}
