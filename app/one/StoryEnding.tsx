"use client";

import { useRef } from "react";
import GameMenu from "@/components/GameMenu";

/** The end of the game, shown over the clinic film's last shot of transformed Venus. */
export default function StoryEnding() {
  const dialog = useRef<HTMLDialogElement>(null);
  const choose = (name: string) => () => { dialog.current?.dispatchEvent(new Event(name)); };
  return (
    <dialog ref={dialog} id="story-ending" aria-labelledby="story-ending-title">
      <h1 id="story-ending-title">LIQUIDATION COMPLETE</h1>
      <GameMenu
        className="story-ending-actions"
        ariaLabel="Liquidation complete"
        orientation="horizontal"
        withinDialog
        isBlocked={() => !dialog.current?.open}
        items={[
          { id: "ending-play-again", label: "PLAY AGAIN", onSelect: choose("ending-play-again") },
          { id: "ending-back-to-title", label: "BACK TO TITLE", onSelect: choose("ending-back-to-title") },
        ]}
      />
    </dialog>
  );
}
