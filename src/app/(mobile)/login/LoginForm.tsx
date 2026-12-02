"use client";

import { useActionState, useState } from "react";
import { cn } from "@/lib/utils";
import { loginAction } from "./actions";

interface DemoUser {
  username: string;
  name: string;
  age: number;
  persona: string;
}

export default function LoginForm({ users, password }: { users: DemoUser[]; password: string }) {
  const [error, action, pending] = useActionState(loginAction, null);
  const [username, setUsername] = useState("");
  const [pwd, setPwd] = useState("");

  return (
    <>
      <form action={action} className="card p-5 space-y-2.5">
        <input
          name="username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="使用者代號"
          className="field"
          autoComplete="username"
        />
        <input
          name="password"
          type="password"
          value={pwd}
          onChange={(e) => setPwd(e.target.value)}
          placeholder="密碼"
          className="field"
          autoComplete="current-password"
        />
        {error && <p className="text-sm font-medium text-red-600">{error}</p>}
        <button disabled={pending} className="w-full btn-primary rounded-xl py-3.5 text-base disabled:opacity-60">
          {pending ? "登入中…" : "登入"}
        </button>
      </form>

      <div className="flex items-baseline justify-between mt-7 mb-3 px-1">
        <h2 className="text-[17px] font-semibold tracking-tight text-neutral-900">Demo 帳號</h2>
        <span className="text-[13px] text-neutral-500">點選帶入・密碼 {password}</span>
      </div>
      <div className="space-y-2">
        {users.map((u) => {
          const on = username === u.username;
          return (
            <button
              key={u.username}
              type="button"
              onClick={() => {
                setUsername(u.username);
                setPwd(password);
              }}
              className={cn(
                "w-full text-left rounded-2xl px-4 py-3 flex items-center gap-3 border transition",
                on ? "bg-blue-50/80 border-blue-400 ring-4 ring-blue-500/10" : "bg-white/80 border-white shadow-sm hover:border-neutral-200",
              )}
            >
              <span
                className={cn(
                  "grid place-items-center w-10 h-10 rounded-full text-[15px] font-bold shrink-0",
                  on ? "bg-linear-to-br from-blue-500 to-blue-300 text-white" : "bg-neutral-100 text-neutral-600",
                )}
              >
                {u.name.slice(0, 1)}
              </span>
              <span className="min-w-0">
                <span className="block text-[15px] font-semibold text-neutral-900">
                  {u.name}
                  <span className="text-neutral-500 font-medium ml-1.5">
                    {u.age} 歲・@{u.username}
                  </span>
                </span>
                <span className="block text-[13px] text-neutral-600 mt-0.5 truncate">{u.persona}</span>
              </span>
            </button>
          );
        })}
      </div>
    </>
  );
}
