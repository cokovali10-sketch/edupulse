"use client";

import dynamic from "next/dynamic";

export const CosmicScrollDynamic = dynamic(
  () => import("./cosmic-scroll-scene").then((m) => m.CosmicScrollScene),
  { ssr: false },
);
