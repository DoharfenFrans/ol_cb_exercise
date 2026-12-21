/**
 * Data model reference (JSDoc typedefs). The runtime equivalent is src/js/schema.js,
 * which `npm run typecheck` uses to validate every piece of content.
 *
 * @typedef {{label:string,url:string}} ReferenceLink
 * @typedef {{id:string,text:string,correct:boolean,why:string}} AnswerOption
 * @typedef {{id:string,label:string,points:number,category?:'objective'|'reasoning'|'style',
 *   any?:RegExp[],all?:RegExp[],none?:RegExp[],order?:RegExp[],atLeast?:number,fix:string,good?:string}} RubricCriterion
 * @typedef {{id:string,label:string,input:'code'|'text',lang?:string,placeholder?:string,minWords?:number,
 *   criteria:RubricCriterion[],reference?:{lang?:string,text:string}}} RubricPart
 * @typedef {{id:string,module:string,level:'foundational'|'practical'|'advanced',kind:'mcq'|'rubric'|'order'|'spoken',
 *   title:string,prompt:string,hints:string[],steps:string,evidence:string,mistakes:string,interview:string,
 *   related:string[],topic:string}} Question
 * @typedef {{id:string,title:string,minutes:number,md:string,deep?:string}} Lesson
 * @typedef {{id:string,day:1|2,title:string,minutes:number,difficulty:string,objectives:string[],lessons:Lesson[],
 *   commands:{cmd:string,lang:string,explain:string}[],checklist:{title:string,steps:string[]},
 *   challenges:Question[],refs:ReferenceLink[]}} Module
 * @typedef {{questionId:string,at:number,answer:any,ratio:number,hints:number,final:number}} Attempt
 * @typedef {{text:string,updatedAt:number}} StudyNote
 * @typedef {{id:string,startedAt:number,deadlineAt:number,answers:Object,flags:Object,submittedAt:number|null,auto:boolean}} MockSession
 * @typedef {{id:string,startedAt:number,submittedAt:number,auto:boolean,answers:Object,flags:Object,selfReview:Object,summary:{total:number,max:number}}} MockResult
 * @typedef {{version:number,prefs:Object,modules:Object,attempts:Object,hints:Object,drafts:Object,bookmarks:Object,
 *   revealed:Object,notes:Object,checklist:Object,studyTime:Object,mock:{session:MockSession|null,results:MockResult[]}}} UserProgress
 */
export const TYPES_DOC = 'See JSDoc typedefs above.';
