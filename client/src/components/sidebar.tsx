import Image from "next/image";
import Link from "next/link";

import { Navigation } from "./navigation";
import { DottedSeparator } from "./dotted-separator";


export const Sidebar = () => {
  return (
    <aside className="h-full w-full border-r bg-neutral-100/80 p-4">
        <Link href="/">
            <Image src="/logo.svg" alt="logo" width={164} height={48} />
        </Link>
        <DottedSeparator className="my-4" />
        <Navigation/>
        <p className="mt-6 px-3 text-xs leading-relaxed text-neutral-400">Plan around the time you really have. Only confirmed time counts.</p>
    </aside>
  );
};