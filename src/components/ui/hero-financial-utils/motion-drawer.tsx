"use client";

// 側邊抽屜（手機版選單）：點按鈕從左或右滑出
import { Menu, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import type React from "react";
import { useState } from "react";
import { cn } from "@/lib/utils";

interface Props {
  children: React.ReactNode;
  direction?: "left" | "right";
  width?: number;
  backgroundColor?: string;
  btnClassName?: string;
  clsBtnClassName?: string;
  contentClassName?: string;
}

export default function MotionDrawer({
  children,
  direction = "left",
  width = 300,
  backgroundColor = "#ffffff",
  btnClassName,
  clsBtnClassName,
  contentClassName,
}: Props) {
  const [open, setOpen] = useState(false);
  const offset = direction === "left" ? -width : width;
  return (
    <>
      <button aria-label="開啟選單" onClick={() => setOpen(true)} className={cn("z-20", btnClassName)}>
        <Menu size={20} />
      </button>
      <AnimatePresence>
        {open && (
          <>
            <motion.div
              className="fixed inset-0 z-40 bg-black/30"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpen(false)}
            />
            <motion.aside
              className={cn("fixed top-0 bottom-0 z-50 p-5", direction === "left" ? "left-0" : "right-0", contentClassName)}
              style={{ width, backgroundColor }}
              initial={{ x: offset }}
              animate={{ x: 0 }}
              exit={{ x: offset }}
              transition={{ type: "spring", stiffness: 320, damping: 34 }}
            >
              <button
                aria-label="關閉選單"
                onClick={() => setOpen(false)}
                className={cn("absolute top-4 p-2 rounded-full", direction === "left" ? "right-4" : "left-4", clsBtnClassName)}
              >
                <X size={18} />
              </button>
              <div onClick={() => setOpen(false)}>{children}</div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
