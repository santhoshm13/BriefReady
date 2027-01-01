import {cloud,openVersion,withQuestionEdits,type ProjectRow} from "./projects";
export type ClientBrief={title:string;revision:number;scope:string;tasks:string[];questions:string[]};
export type ClientResponse={decision:"approve"|"changes";tasks:boolean[];answers:string[];note:string};
export type Invitation={id:string;brief:ClientBrief;answered_at:string|null;expires_at:string;revoked:boolean;response:ClientResponse|null};

export async function createLink(row:ProjectRow,owner:string){
  if(!cloud)throw Error("Sign in first.");
  const draft=await openVersion(row,owner);
  const review=draft.result && withQuestionEdits(draft.result,draft.questionEdits);
  if(!review || draft.text!==draft.source)throw Error("Analyze the request and save a version before sharing.");
  const brief:ClientBrief={title:row.title,revision:row.revision,scope:review.brief,tasks:review.checklist,
    questions:[...review.questions,...review.remainingQuestions].map(q=>q.question)};
  if(!confirm("Share the saved brief, checklist and questions for "+row.title+" version "+row.revision+"? Anyone with the link can read and respond once for seven days. Only send it to the intended client."))return;
  const {error}=await cloud.from("briefready_reviews").insert({project_id:row.project_id,revision:row.revision,brief});
  if(error)throw Error("Could not create a client link. Check that client reviews are enabled in Supabase.");
  return true;
}
