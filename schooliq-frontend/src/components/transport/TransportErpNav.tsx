"use client";

import React from "react";
import {
  Map,
  UserCheck,
  ListChecks,
  Bus,
  Link2,
  MapPin,
  Route,
} from "lucide-react";
import { ModuleIconNav, ModuleIconNavItem } from "@/components/ui/ModuleIconNav";

const navItems: ModuleIconNavItem[] = [
  { label: "Route Master", href: "/transport/route-master", icon: Map },
  { label: "Route Assign Master", href: "/transport/route-assign", icon: UserCheck },
  { label: "Transport Route List", href: "/transport/route-list", icon: ListChecks },
  { label: "Vehicles", href: "/transport/vehicles", icon: Bus },
  { label: "Assign Vehicle", href: "/transport/assign-vehicle", icon: Link2 },
  { label: "Pickup Points", href: "/transport/pickup-points", icon: MapPin },
  { label: "Route Pickup Points", href: "/transport/route-pickup-points", icon: Route },
];

export const TransportErpNav: React.FC = () => (
  <ModuleIconNav
    items={navItems}
    ariaLabel="Transport management modules"
    basePath="/transport"
  />
);
