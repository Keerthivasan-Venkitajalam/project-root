// What `critwall --help` says. The website makes its table of options from it.
export const HELP = `Four reviewers look at one web page in the browser you have, check each other, and agree on one list.

  critwall <address or file.html>      review a page
  critwall checks                      list every check and what it is held against
  critwall mcp                         run as an MCP server on stdin and stdout
  critwall connect <agent>             how to add it to claude, codex, kiro or other

  --html <file>        write the report as one HTML file, with pictures
  --json [file]        write the review as JSON (to stdout without a file)
  --only <names>       aesthetic, flow, accessibility, persona (comma between them)
  --fail-on <weight>   exit with 1 at: stops (default), slows, look, never
  --memory <folder>    where to keep what the last review said (default .critwall)
  --no-memory          do not compare with the last review, and keep nothing
  --interact           also press safe buttons and hover menus, to check dialogs, menus and messages
  --model <name>       experimental: a local model finds text in pictures and lists doubts about wording,
                       for example qwen3.5:2b in Ollama (crops of the page go to --endpoint)
  --browser <name>     chrome, msedge or chromium (default: the first one found)
  --words <model>      let a model rephrase the findings, for example llama3.2 in Ollama
  --endpoint <url>     an OpenAI-compatible address (default http://localhost:11434/v1)

It never types or sends a form. Without --interact it never presses a button either.`;
