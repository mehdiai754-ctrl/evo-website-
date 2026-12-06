"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/field";

// Phase 1: UI only. Nothing is sent; Phase 2 wires a server action.
export function ContactForm() {
  const [sent, setSent] = useState(false);

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSent(true);
  }

  if (sent) {
    return (
      <p role="status" className="border border-ink p-6 text-sm">
        Thanks — in the live site your message would now be on its way. <span className="text-muted">(Demo: nothing was sent.)</span>
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <Input name="name" label="Name" autoComplete="name" required />
      <Input name="email" label="Email" type="email" autoComplete="email" required />
      <Input name="order" label="Order reference (optional)" placeholder="EVO-XXXXXXXX" />
      <Textarea name="message" label="Message" required minLength={10} />
      <Button type="submit" className="self-start">Send message</Button>
    </form>
  );
}
