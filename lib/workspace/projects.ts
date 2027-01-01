import { z } from "zod";
import { createClient } from "@supabase/supabase-js";
import { auditEvidence } from "../ai/audit";
import { replay } from "./review";
import type { Review } from "../rules";

export type ProjectRef={project_id:string;revision:number;title:string;owner:string};
export type ProjectRow=Omit<ProjectRef,"owner"> & {saved_at:string};
const editsSchema = z.object({
  questionEdits: z.record(z.string(), z.object({
    baseQuestion: z.string(), baseOptions: z.array(z.string()),
    question: z.string(), options: z.array(z.string()),
  })).optional(),
  customCopy: z.partialRecord(z.enum(["plain","whatsapp","slack","email"]),
    z.object({base:z.string(),value:z.string()})).optional(),
});

export function readEdits(value: unknown) {
  return editsSchema.safeParse(value).data ?? {};
}

export function withQuestionEdits(review: Review, edits: Draft["questionEdits"]) {
  const apply = (q: Review["questions"][number]) => {
    const edit = edits?.[q.findingId];
    if (!edit || edit.baseQuestion !== q.question ||
        JSON.stringify(edit.baseOptions) !== JSON.stringify(q.options)) return q;
    return {...q, question: edit.question, options: edit.options};
  };
  return {...review, questions: review.questions.map(apply), remainingQuestions: review.remainingQuestions.map(apply)};
}

export type Draft=z.infer<typeof editsSchema> & {origins?:string[];reviewOrigins?:string[];text:string;source:string;result:Review|null;project?:ProjectRef};
const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const cloud=typeof window!=="undefined" && url && key ? createClient(url,key) : null;

export function readSnapshot(value:unknown): Draft {
  const draft=value as Draft;
  if(!draft || typeof draft.text!=="string" || typeof draft.source!=="string")
    throw Error("This version could not be read.");
  const result=draft.result ? replay(draft.result) : null;
  if(result && auditEvidence(draft.source,result).rows.some(row=>!row.blockedReason&&!row.evidence))
    throw Error("This version has incomplete source evidence. Your draft is unchanged.");
  return {...readEdits(draft),text:draft.text,source:draft.source,result,origins:draft.origins,reviewOrigins:draft.reviewOrigins};
}

const columns="project_id,revision,title,saved_at";
export async function listProjects(projectId?:string){
  if(!cloud)throw Error("Supabase is unavailable.");
  const rows:ProjectRow[]=[];
  for(let offset=0;;offset+=100){
    const query=projectId
      ? cloud.from("briefready_versions").select(columns).eq("project_id",projectId).order("revision",{ascending:false})
      : cloud.from("briefready_projects").select(columns).order("saved_at",{ascending:false}).order("project_id");
    const {data,error}=await query.range(offset,offset+99);
    if(error)throw Error("Could not load projects. Check your connection and sign in again.");
    rows.push(...data);
    if(data.length<100)return rows;
  }
}
export async function deleteSaved(owner:string, projectId:string, revision?:number){
  if(!cloud) throw Error("Sign in to delete saved work.");
  let query=cloud.from("briefready_versions").delete({count:"exact"})
    .eq("owner_id",owner).eq("project_id",projectId);
  if(revision!==undefined) query=query.eq("revision",revision);
  const {error,count}=await query;
  if(error || !count) throw Error("Could not delete this item. Refresh your projects and try again.");
}

export async function saveVersion(draft:Draft,destination:ProjectRow | {title:string},owner:string){
  if(!cloud)throw Error("Supabase is unavailable.");
  const base="project_id" in destination ? destination : null;
  const entry={project_id:base?.project_id??crypto.randomUUID(),revision:(base?.revision??0)+1,title:destination.title.trim()};
  const {text,source,result,origins,reviewOrigins}=draft;
  const {error}=await cloud.from("briefready_versions").insert({...entry,snapshot:{...readEdits(draft),text,source,result,origins,reviewOrigins}});
  if(error?.code==="23505")throw Error("A newer version exists. Open the latest version or save this draft as a new project.");
  if(error)throw Error("Could not save this version. Your local draft is unchanged. Check your connection and retry.");
  return {...entry,owner};
}

export async function openVersion(row:ProjectRow,owner:string){
  if(!cloud)throw Error("Supabase is unavailable.");
  const {data,error}=await cloud.from("briefready_versions").select("snapshot")
    .eq("project_id",row.project_id).eq("revision",row.revision).single();
  if(error)throw Error("Unable to open this version. Your draft is unchanged.");
  return {...readSnapshot(data.snapshot),project:{project_id:row.project_id,title:row.title,revision:row.revision,owner}};
}
