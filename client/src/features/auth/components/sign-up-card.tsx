"use client"

import { z } from "zod";
import Link from "next/link";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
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
import { DottedSeparator } from "@/components/dotted-separator"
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
    <Card className="w-full h-full md:w-[487px] border-none shadow-none">
      <CardHeader className="flex flex-col items-center justify-center text-center p-7">
        <CardTitle className="text-2xl">
          Sign Up
        </CardTitle>
        <CardDescription>
          By signing up, you agree to our{" "}
          <Link href="/privacy">
            <span className="text-primary">Privacy Policy</span>
          </Link>{" "}
          and{" "}
          <Link href="/terms">
            <span className="text-primary">Terms of Service</span>
          </Link>
        </CardDescription>
      </CardHeader>
      <div className="px-7">
        <DottedSeparator/>
      </div>
      <CardContent>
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
            <Button disabled={isPending} size="lg" type="submit" className="w-full py-7">
              Register
            </Button>
          </FieldGroup>
        </form>
      </CardContent>
      <CardContent>
        {googleError && (
          <p role="alert" className="mb-3 text-center text-sm text-destructive">{googleError}</p>
        )}
        <GoogleSignInButton label="Sign up with Google" disabled={isPending} continuePath={continuePath} />
      </CardContent>
      <div className="px-7">
        <DottedSeparator />
      </div>
      <CardFooter className="p-7 flex items-center justify-center">
        <p>
          Already have an account?
          <Link href={authPageHref("/sign-in", continuePath)}>
            <span className="text-primary">&nbsp;Sign In</span>
          </Link>
        </p>
      </CardFooter>
    </Card>
  )
}
