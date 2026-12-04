import css from "../../styles/sbt/shared-plan.css?inline";

export const prerender = true;
export const GET = () => new Response(css, {
  headers: { "Content-Type": "text/css; charset=utf-8" },
});
