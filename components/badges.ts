// Drop images into /public/badges using these file names.
export type Badge = { id: string; name: string; hex: string; src: string };

export const badges: Badge[] = [
  { id: "ghost", name: "Ghost", hex: "#1a1a1a", src: "/badges/ghost.png" },
  {
    id: "burgundy",
    name: "Burgundy",
    hex: "#5b6334",
    src: "/badges/Burgundy.png",
  },
  { id: "og", name: "OG", hex: "#1c2a4a", src: "/badges/og.png" },
  { id: "orange", name: "Orange", hex: "#e8701a", src: "/badges/orange.png" },
  { id: "white", name: "White", hex: "#f2f0ea", src: "/badges/white.png" },
  { id: "green", name: "Green", hex: "#2e8b57", src: "/badges/green.png" },
  { id: "blue", name: "Blue", hex: "#1e90ff", src: "/badges/blue.png" },
];
