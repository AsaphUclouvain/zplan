"use client";
import { useEffect } from "react";
import { useFormContext, Controller } from "react-hook-form";
import { Button } from "@/components/ui/button"
import {
  Field,
  FieldGroup,
  FieldLabel,
  FieldSet,
} from "@/components/ui/field"
import { Textarea } from "@/components/ui/textarea"
import { steps_wall, STEP_KEY } from "../constants"
import { setCookie, getCookie } from "@/lib/cookie"

const INDEX = 0;

export function GoalDescription({ setIndex }: { setIndex: (i: number) => void }) {
    const { control, trigger, watch } = useFormContext();

    const description = watch("description");
    useEffect(()=>{
        const maxInt = (a: number, b: number)=>{
            if (a > b)
                return a;
            return b;
        }
        const fieldChecker = async ()=>{
            const isValid = await trigger(["description"]);
            const lastStep = parseInt(getCookie(STEP_KEY) || "0") || 0;
            if (isValid){
                setCookie(STEP_KEY, String(maxInt(INDEX + 1, lastStep)));
            }else{
                setCookie(STEP_KEY, String(INDEX));
            }
        }
        fieldChecker();
    }, [description]);

    const handleNext = async () => {
        const isValid = await trigger(["description"]);
        if (isValid) setIndex(INDEX + 1);
    };

    return (
        <div className="space-y-4">
            <Controller
                name="description"
                control={control}
                render={({ field }) => (
                <FieldGroup>
                    <FieldSet>
                        <FieldGroup>
                        <Field>
                            <FieldLabel htmlFor="description">
                                Describe your goal in few words
                            </FieldLabel>
                            <Textarea
                                {...field}
                                id="goal-description"
                                placeholder="Description de l'objectif" 
                                className="resize-none"
                            />
                        </Field>
                        </FieldGroup>
                    </FieldSet>
                </FieldGroup>
                )}
            >
            </Controller>
            <div className="flex gap-2">
                <Button type="button" onClick={handleNext}>
                    Next
                </Button>
                <Button variant="ghost" type="button">
                    Cancel
                </Button>
        </div>
        </div>
    );
}


