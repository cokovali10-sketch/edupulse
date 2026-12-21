"use client";

import dynamic from "next/dynamic";

export const NeuralCoreDynamic = dynamic(
  () => import("./neural-core").then((m) => m.NeuralCore),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[240px] w-full items-center justify-center sm:h-[280px]">
        <div className="h-28 w-28 animate-pulse rounded-full border border-primary/30 bg-primary/10 blur-[1px]" />
      </div>
    ),
  },
);
