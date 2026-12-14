"use client";

import dynamic from "next/dynamic";

/** The three.js pond, fetched after the page is interactive. Until it draws, the parent's own background shows. */
export const PondCanvas = dynamic(() => import("./pond"), { ssr: false });
