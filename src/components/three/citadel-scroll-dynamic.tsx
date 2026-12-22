"use client";

import dynamic from "next/dynamic";

export const CitadelScrollDynamic = dynamic(
  () => import("./citadel-scroll-scene").then((m) => m.CitadelScrollScene),
  { ssr: false }
);
