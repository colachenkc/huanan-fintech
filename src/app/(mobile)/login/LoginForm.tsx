"use client";

import { useActionState, useState } from "react";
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
      <form action={action} className="bg-white rounded-2xl shadow-sm p-5 space-y-3">
        <input
          name="username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="使用者代號"
          className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm"
          autoComplete="username"
        />
        <input
          name="password"
          type="password"
          value={pwd}
          onChange={(e) => setPwd(e.target.value)}
          placeholder="密碼"
          className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm"
          autoComplete="current-password"
        />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button disabled={pending} className="w-full bg-brand text-white rounded-xl py-3 font-medium disabled:opacity-60">
          {pending ? "登入中…" : "登入"}
        </button>
      </form>

      <h2 className="text-xs text-slate-500 mt-6 mb-2">Demo 帳號（點選自動帶入，密碼皆為 {password}）</h2>
      <div className="space-y-2">
        {users.map((u) => (
          <button
            key={u.username}
            type="button"
            onClick={() => {
              setUsername(u.username);
              setPwd(password);
            }}
            className={`w-full text-left bg-white rounded-xl px-4 py-3 border ${username === u.username ? "border-brand" : "border-transparent"}`}
          >
            <div className="text-sm font-medium">
              {u.name}（{u.age} 歲）<span className="text-slate-400 font-normal ml-1">@{u.username}</span>
            </div>
            <div className="text-xs text-slate-500 mt-0.5">{u.persona}</div>
          </button>
        ))}
      </div>
    </>
  );
}
