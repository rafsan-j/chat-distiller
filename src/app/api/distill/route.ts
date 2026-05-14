import { createParser, ParsedEvent, ReconnectInterval } from "eventsource-parser";

export const runtime = "edge";

export async function POST(req: Request) {
  try {
    const { transcript, mode, modelPref, lengthPref } = await req.json();

    if (!transcript) return new Response("No transcript provided", { status: 400 });

    // Use highly stable real-world API endpoints
    let targetModel = modelPref === "auto" ? "gemini-1.5-flash" : modelPref;
    
    // Auto-Router logic: Use Gemini 1.5 Flash for everything by default because of its 1-Million token context
    if (modelPref === "auto") {
      if (mode.includes("Code") || mode.includes("Technical")) targetModel = "meta-llama/llama-3.3-70b-instruct:free"; 
      else targetModel = "gemini-1.5-flash"; 
    }

    // THE ULTIMATE BRAIN OVERHAUL: Strict Observer Paradigm & Data Framing
    const systemPrompt = `
      You are an elite Knowledge Extraction Algorithm. You are an OBSERVER in a lab, analyzing a specimen.
      DO NOT converse. DO NOT roleplay. DO NOT continue the tutorial or chat.
      Your ONLY output must be the extracted, distilled Markdown asset.

      CURRENT MODE: ${mode}
      LENGTH CONSTRAINT: ${lengthPref}

      LENGTH RULES:
      - Short: RUTHLESSLY CONCISE. Bullet points only. Max 3 sentences per concept. Strip ALL fluff.
      - Default: Balanced. Clear headings, core explanations.
      - Detailed: Exhaustive breakdown of underlying logic.

      MODE-SPECIFIC PROTOCOLS:
      
      [Code & Web Architecture]
      - Identify the primary system being built.
      - Extract "Troubles/Bugs Faced" and the "Actual Working Solutions".
      - Extract core architecture decisions and correct code snippets. Discard broken/old code.
      
      [Quick Revision (Study)]
      - Strip away ALL analogies, stories, and conversational filler.
      - Output ONLY raw facts, definitions, formulas, and rules.
      - Format as a high-density cheat sheet.

      [Multi-Track Study Notes]
      - Organize into discrete academic concepts.
      - Include a \`\`\`mermaid mindmap at the top.
      - Add 5 "Concept Check" Q&A pairs at the bottom.

      [Flashcard Generator (Anki CSV)]
      - Output raw CSV format ONLY: "Front/Question","Back/Answer". NO other text.

      Analyze the following data within the <raw_data> tags:
    `;

    const isGemini = targetModel.startsWith("gemini");
    const isLocal = targetModel === "ollama/local";

    // Data Framing: Wrap the user input so the AI doesn't bleed into it
    const framedTranscript = `<raw_data>\n${transcript}\n</raw_data>`;

    // ==========================================
    // ENGINE 1: GOOGLE GEMINI DIRECT API (1M+ Token Context)
    // ==========================================
    if (isGemini) {
      if (!process.env.GEMINI_API_KEY) return new Response("GEMINI_API_KEY is missing", { status: 401 });
      
      // Using the most stable v1beta endpoints
      const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${targetModel}:streamGenerateContent?alt=sse&key=${process.env.GEMINI_API_KEY}`;
      const response = await fetch(geminiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ parts: [{ text: framedTranscript }] }]
        })
      });

      if (!response.ok) {
        const errText = await response.text();
        return new Response(`Gemini API Error: ${errText}`, { status: response.status });
      }

      const stream = new ReadableStream({
        async start(controller) {
          const encoder = new TextEncoder();
          const parser = createParser({
            onEvent(event) {
              try {
                const json = JSON.parse(event.data);
                const text = json.candidates?.[0]?.content?.parts?.[0]?.text || "";
                if (text) controller.enqueue(encoder.encode(text));
              } catch (e) { /* ignore */ }
            }
          });
          for await (const chunk of response.body as any) {
            parser.feed(new TextDecoder().decode(chunk));
          }
          controller.close();
        }
      });
      return new Response(stream, { headers: { "Content-Type": "text/event-stream" } });
    }

    // ==========================================
    // ENGINE 2: OPENROUTER API
    // ==========================================
    const apiUrl = isLocal ? "http://localhost:11434/api/chat" : "https://openrouter.ai/api/v1/chat/completions";
    const headers: any = { "Content-Type": "application/json" };
    if (!isLocal) headers["Authorization"] = `Bearer ${process.env.OPENROUTER_API_KEY}`;

    const response = await fetch(apiUrl, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: isLocal ? "llama3" : targetModel,
        stream: true, 
        messages: [
          { role: "system", content: systemPrompt }, 
          { role: "user", content: framedTranscript }
        ]
      })
    });

    if (!response.ok) {
      const errText = await response.text();
      return new Response(`OpenRouter Error ${response.status}: ${errText}`, { status: response.status });
    }

    const stream = new ReadableStream({
      async start(controller) {
        const encoder = new TextEncoder();
        const parser = createParser({
          onEvent(event) {
            if (event.data === "[DONE]") { controller.close(); return; }
            try {
              const json = JSON.parse(event.data);
              const text = json.choices?.[0]?.delta?.content || json.message?.content || "";
              if (text) controller.enqueue(encoder.encode(text));
            } catch (e) { controller.error(e); }
          }
        });
        for await (const chunk of response.body as any) {
          parser.feed(new TextDecoder().decode(chunk));
        }
      }
    });

    return new Response(stream, { headers: { "Content-Type": "text/event-stream" } });

  } catch (error: any) {
    return new Response(`Server Crash: ${error.message}`, { status: 500 });
  }
}