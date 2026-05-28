"use client";

import { useMutation } from "convex/react";
import { Mail, Send } from "lucide-react";
import { FormEvent, useState } from "react";
import { toast } from "sonner";

import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export function ContactSection() {
  const submitContact = useMutation(api.contact.submit);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);

    try {
      await submitContact({ name, email, message });
      setName("");
      setEmail("");
      setMessage("");
      toast.success("Message sent.");
    } catch {
      toast.error("Unable to send your message.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section id="contact" className="border-t px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-[0.85fr_1.15fr] lg:items-start">
        <div>
          <div className="mb-4 flex size-10 items-center justify-center rounded-md bg-muted text-muted-foreground">
            <Mail className="size-5" />
          </div>
          <h2 className="text-3xl font-semibold tracking-tight">
            Bring a workflow that should already be easier.
          </h2>
          <p className="mt-4 max-w-xl leading-7 text-muted-foreground">
            Send a short note about the process, team, or knowledge base you
            want to improve. Email delivery is the next integration step; this
            portfolio version stores submissions in Convex and logs the event.
          </p>
        </div>

        <Card className="border-border/80 shadow-none">
          <CardContent className="p-5">
            <form className="space-y-4" onSubmit={handleSubmit}>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="space-y-1.5">
                  <span className="text-xs font-medium text-muted-foreground">
                    Name
                  </span>
                  <Input
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    required
                    autoComplete="name"
                  />
                </label>
                <label className="space-y-1.5">
                  <span className="text-xs font-medium text-muted-foreground">
                    Email
                  </span>
                  <Input
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    required
                    autoComplete="email"
                  />
                </label>
              </div>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-muted-foreground">
                  Message
                </span>
                <Textarea
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  required
                  className="min-h-32 resize-none"
                />
              </label>
              <Button type="submit" className="gap-2" disabled={isSubmitting}>
                {isSubmitting ? "Sending..." : "Send message"}
                <Send className="size-4" />
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
