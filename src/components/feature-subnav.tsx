"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Route } from "next";

import { cn } from "@/lib/utils";

type FeatureSubnavItem = {
  label: string;
  href: `/${string}`;
};

type FeatureSubnavProps = {
  items: FeatureSubnavItem[];
};

export function FeatureSubnav({ items }: FeatureSubnavProps) {
  const pathname = usePathname();

  return (
    <nav className="feature-subnav" aria-label="Feature sections">
      {items.map((item) => {
        const active =
          pathname === item.href ||
          (item.href !== "/portal/recruiting" && pathname.startsWith(item.href));

        return (
          <Link
            key={item.href}
            href={item.href as Route}
            className={cn("feature-subnav-link", active && "feature-subnav-link-active")}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
