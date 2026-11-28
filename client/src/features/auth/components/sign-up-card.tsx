"use client"

import { z } from "zod";
import Link from "next/link";
import { FcGoogle } from "react-icons/fc";
import { FaGithub } from "react-icons/fa";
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
import { DottedSeparator } from "@/components/dotted-separator"
import { registerSchema } from "../schemas"
import { useRegister } from "../api/use-register"



export function SignUpCard() {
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
          mutate(
            {
              data: values,
              config: {withCredentials: true }
            }
        );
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
            <span className="text-blue-700">Privacy Policy</span>
          </Link>{" "}
          and{" "}
          <Link href="/terms">
            <span className="text-blue-700">Terms of Service</span>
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
        <div className="flex items-center justify-center gap-2 w-full">
            <Button disabled={isPending} variant="outline" size="lg">
                <FcGoogle className="w-6 h-6"/>
            </Button>
            <Button disabled={isPending} variant="outline" size="lg">
                <FaGithub className="w-6 h-6"/>
            </Button>
        </div>
      </CardContent>
      <div className="px-7">
        <DottedSeparator />
      </div>
      <CardFooter className="p-7 flex items-center justify-center">
        <p>
          Already have an account?
          <Link href="/sign-in">
            <span className="text-blue-700">&nbsp;Sign In</span>
          </Link>
        </p>
      </CardFooter>
    </Card>
  )
}
