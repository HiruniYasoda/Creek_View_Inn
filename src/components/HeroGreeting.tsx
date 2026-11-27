"use client";

import { useEffect, useState } from "react";
import { Sun, Moon } from "lucide-react";

export default function HeroGreeting() {
  const [greeting, setGreeting] = useState<{ text: string; icon: React.ReactNode }>({
    text: "Welcome",
    icon: <Sun size={16} />
  });

  useEffect(() => {
    const hours = new Date().getHours();
    if (hours < 12) {
      setGreeting({ text: "Good Morning", icon: <Sun size={16} /> });
    } else if (hours < 17) {
      setGreeting({ text: "Good Afternoon", icon: <Sun size={16} /> });
    } else {
      setGreeting({ text: "Good Evening", icon: <Moon size={16} /> });
    }
  }, []);

  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem" }}>
      {greeting.icon}
      <span>{greeting.text}</span>
    </span>
  );
}

