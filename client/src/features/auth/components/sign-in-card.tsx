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
import { DottedSeparator } from "@/components/dotted-separator"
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
    <Card className="w-full h-full md:w-[487px] border-none shadow-none">
      <CardHeader className="flex items-center justify-center text-center p-7">
        <CardTitle>Login to your account</CardTitle>
      </CardHeader>
      <div className="px-7">
        <DottedSeparator/>
      </div>
      <CardContent>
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
            <Button disabled={isPending} type="submit" size="lg" className="w-full py-7">
              Login
            </Button>
          </FieldGroup>
        </form>
      </CardContent>
      <CardContent>
        {googleError && (
          <p role="alert" className="mb-3 text-center text-sm text-destructive">{googleError}</p>
        )}
        <GoogleSignInButton label="Continue with Google" disabled={isPending} continuePath={continuePath} />
      </CardContent>
      <div className="px-7">
        <DottedSeparator />
      </div>
      <CardFooter className="p-7 flex items-center justify-center">
        <p>
          Don&apos;t have an account?
          <Link href={authPageHref("/sign-up", continuePath)}>
            <span className="text-primary">&nbsp;Sign Up</span>
          </Link>
        </p>
      </CardFooter>
    </Card>
  )
}
