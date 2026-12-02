"use client";

// 依序淡入的動畫包裝：元素進入畫面時，依 animationNum 決定出現順序（模糊 → 清晰、由上往下）
import { motion, useInView, type HTMLMotionProps } from "motion/react";
import type React from "react";
import { cn } from "@/lib/utils";

type Tag = "div" | "h1" | "h2" | "p" | "span" | "button" | "img" | "section" | "a";

type Props = {
  as?: Tag;
  animationNum: number;
  timelineRef: React.RefObject<HTMLElement | null>;
  className?: string;
  children?: React.ReactNode;
  /** 每一個順序之間的間隔（秒） */
  stagger?: number;
} & Omit<HTMLMotionProps<"div">, "ref" | "children">;

const variants = {
  hidden: { opacity: 0, y: -20, filter: "blur(10px)" },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    filter: "blur(0px)",
    transition: { delay: i, duration: 0.5, ease: [0.22, 1, 0.36, 1] as const },
  }),
};

export function TimelineAnimation({ as = "div", animationNum, timelineRef, className, children, stagger = 0.15, ...rest }: Props) {
  const inView = useInView(timelineRef, { once: true });
  const Comp = motion[as] as React.ComponentType<HTMLMotionProps<"div">>;
  return (
    <Comp
      className={cn(className)}
      variants={variants}
      custom={animationNum * stagger}
      initial="hidden"
      animate={inView ? "visible" : "hidden"}
      {...rest}
    >
      {children}
    </Comp>
  );
}
