import type { Metadata } from "next"

import ProjmovieHome from "./projmovie-home"

export const metadata: Metadata = {
  title: "Projmovie — Stories worth staying in for",
  description: "Discover your next favorite film or series on Projmovie.",
}

export default function Page() {
  return <ProjmovieHome />
}
