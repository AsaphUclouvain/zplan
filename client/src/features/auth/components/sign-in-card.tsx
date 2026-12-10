"use client"

import { z } from "zod";
import Link from "next/link";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { GoogleSignInButton } from "./google-sign-in-button";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { loginSchema } from "../schemas";
import { useLogin } from "../api/use-login";
import { authPageHref } from "@/lib/continue-path";



interface SignInCardProps {
  googleError?: string;
  /** The page to open once signed in. */
  continuePath: string;
}

export function SignInCard({ googleError, continuePath }: SignInCardProps) {
    const { mutate, isPending } = useLogin();

    const form = useForm<z.infer<typeof loginSchema>>({
        resolver: zodResolver(loginSchema),
        defaultValues: {
            email: "",
            password: "",
        },
        mode: "onChange",
    })

    const onSubmit = (values: z.infer<typeof loginSchema>) => {
      mutate({ ...values, continue_url: continuePath }, {
          onError: () => {
            form.reset({
              email: form.getValues("email"),
              password: "",
            });
          }
        }
      );
    }

  return (
    <Card className="w-full gap-5 border-none bg-transparent py-0 shadow-none">
      <CardHeader className="gap-1.5 px-0 text-center">
        <CardTitle className="text-2xl font-semibold tracking-tight">Welcome back</CardTitle>
        <p className="text-[13px] text-muted-foreground">Sign in to pick up your plan where you left it.</p>
      </CardHeader>

      <CardContent className="px-0">
        {googleError && (
          <p role="alert" className="mb-3 text-center text-sm text-destructive">{googleError}</p>
        )}
        <GoogleSignInButton label="Continue with Google" disabled={isPending} continuePath={continuePath} />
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
                        required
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
                        required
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
            <Button disabled={isPending} type="submit" size="lg" className="w-full">
              Sign in
            </Button>
          </FieldGroup>
        </form>
      </CardContent>
      <CardFooter className="flex items-center justify-center px-0">
        <p className="text-[13px] text-muted-foreground">
          Don&apos;t have an account?
          <Link href={authPageHref("/sign-up", continuePath)}>
            <span className="font-medium text-primary hover:underline">&nbsp;Sign Up</span>
          </Link>
        </p>
      </CardFooter>
    </Card>
  )
}
