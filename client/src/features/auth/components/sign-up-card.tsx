"use client"

import { z } from "zod";
import Link from "next/link";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { GoogleSignInButton } from "./google-sign-in-button";
import { registerSchema } from "../schemas"
import { useRegister } from "../api/use-register"
import { authPageHref } from "@/lib/continue-path"



interface SignUpCardProps {
  googleError?: string;
  /** The page to open once signed up. */
  continuePath: string;
}

export function SignUpCard({ googleError, continuePath }: SignUpCardProps) {
    const { mutate, isPending } = useRegister();
    const form = useForm<z.infer<typeof registerSchema>>({
          resolver: zodResolver(registerSchema),
          defaultValues: {
              name: "",
              email: "",
              password: "",
          },
          mode: "onChange",
      })

    const onSubmit = (values: z.infer<typeof registerSchema>) => {
          mutate({ ...values, continue_url: continuePath });
    }
  
  return (
    <Card className="w-full gap-5 border-none bg-transparent py-0 shadow-none">
      <CardHeader className="gap-1.5 px-0 text-center">
        <CardTitle className="text-2xl font-semibold tracking-tight">Create your account</CardTitle>
        <p className="text-[13px] text-muted-foreground">Plan around the time you really have. By signing up, you agree to our{" "}
          <Link href="/privacy" className="text-foreground underline underline-offset-2">Privacy Policy</Link> and{" "}
          <Link href="/terms" className="text-foreground underline underline-offset-2">Terms</Link>.</p>
      </CardHeader>

      <CardContent className="px-0">
        {googleError && (
          <p role="alert" className="mb-3 text-center text-sm text-destructive">{googleError}</p>
        )}
        <GoogleSignInButton label="Sign up with Google" disabled={isPending} continuePath={continuePath} />
      </CardContent>
      <div className="flex items-center gap-3 text-xs text-subtle-foreground">
        <span className="h-px flex-1 bg-border" />
        or with email
        <span className="h-px flex-1 bg-border" />
      </div>
      <CardContent className="px-0">
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <FieldGroup>
            <Controller
              name="name"
              control={form.control}
              render={({field, fieldState}) => (
                <div className="flex flex-col gap-6">
                  <div className="grid gap-2">
                    <Field>
                      <FieldLabel>
                        Name
                      </FieldLabel>
                      <Input
                        {...field}
                        type="text"
                        placeholder="Enter your name"
                      />
                    </Field>
                    {fieldState.invalid && (
                      <FieldError errors={[fieldState.error]} />
                    )}
                  </div>
                </div>
              )}
            >
            </Controller>
            <Controller
              name="email"
              control={form.control}
              render={({field, fieldState}) => (
                <div className="flex flex-col gap-6">
                  <div className="grid gap-2">
                    <Field>
                      <FieldLabel>
                        Email
                      </FieldLabel>
                      <Input
                        {...field}
                        type="email"
                        placeholder="Enter email address"
                      />
                    </Field>
                    {fieldState.invalid && (
                      <FieldError errors={[fieldState.error]} />
                    )}
                  </div>
                </div>
              )}
            >
            </Controller>
            <Controller
              name="password"
              control={form.control}
              render={({field, fieldState}) => (
                <div className="grid gap-2">
                  <div className="flex items-center">
                    <Field>
                      <FieldLabel>
                        Password
                      </FieldLabel>
                      <Input
                        {...field}
                        type="password"
                        placeholder="Enter password"
                      />
                    </Field>
                    {fieldState.invalid && (
                      <FieldError errors={[fieldState.error]}/>
                    )}
                  </div>
                </div>
              )}
            >
            </Controller>
            <Button disabled={isPending} size="lg" type="submit" className="w-full">
              Create account
            </Button>
          </FieldGroup>
        </form>
      </CardContent>
      <CardFooter className="flex items-center justify-center px-0">
        <p className="text-[13px] text-muted-foreground">
          Already have an account?
          <Link href={authPageHref("/sign-in", continuePath)}>
            <span className="font-medium text-primary hover:underline">&nbsp;Sign In</span>
          </Link>
        </p>
      </CardFooter>
    </Card>
  )
}
