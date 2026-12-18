import { create } from "zustand";

type Message = { role: "user" | "assistant"; text: string };
type Thread = { messages: Message[]; draft: string; busy: boolean; failed: boolean };
const empty: Thread = {messages:[],draft:"",busy:false,failed:false};
type Assistant = {
  threads: Record<string,Thread>;
  draft: (ticker:string, text:string) => void;
  send: (ticker:string, text:string, retry?:boolean) => Promise<void>;
};

export const useAssistant = create<Assistant>((set,get) => {
  function update(ticker:string, change: Partial<Thread>) {
    set(({threads}) => ({threads:{...threads,[ticker]:{...(threads[ticker] || empty),...change}}}));
  }
  return {
    threads:{},
    draft: (ticker,draft) => update(ticker,{draft}),
    async send(ticker,input,retry=false) {
      const text = input.trim();
      const thread = get().threads[ticker] || empty;
      if (!text || thread.busy) return;
      const messages: Message[] = retry ? thread.messages : [...thread.messages,{role:"user",text}];
      update(ticker,{messages,busy:true,failed:false,draft:retry ? thread.draft : ""});
      try {
        const api = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
        const result = await fetch(api+"/api/chat?ticker="+encodeURIComponent(ticker),{
          method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({query:text}),
          signal:AbortSignal.timeout(90000)
        });
        if (!result.ok) throw new Error();
        const data = await result.json();
        const reply = data.response || data.reply;
        if (typeof reply !== "string" || !reply.trim()) throw new Error();
        update(ticker,{messages:[...messages,{role:"assistant",text:reply}],busy:false});
      } catch {
        update(ticker,{busy:false,failed:true});
      }
    }
  };
});

export function useThread(ticker:string) {
  return useAssistant(s => s.threads[ticker] || empty);
}
