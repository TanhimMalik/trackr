"use client";

import { createContext, useContext } from "react";
import type { Resume } from "@/server/services/resumes";

const ResumesContext = createContext<Resume[]>([]);

/** The person's resumes, for the forms and menus that pick one. */
export const ResumesProvider = ResumesContext.Provider;

export const useResumes = () => useContext(ResumesContext);
