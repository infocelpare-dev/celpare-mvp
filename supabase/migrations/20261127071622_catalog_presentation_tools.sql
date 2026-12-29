-- Catalogue: a Presentations category, Beautiful.ai, Plus AI and Napkin AI,
-- and Gamma and Canva filed under it (founder, 2026-11-27).
--
-- WHY. Asked which AI tool makes a presentation, Ask Celpare could only draw
-- on Gamma and Canva, and neither sat in a presentations category: Gamma was
-- under Writing and productivity, Canva under Design.
--
-- FACTS ONLY, read on each tool's own site on 2026-11-27. No price is written
-- (D13, D30).
-- - Beautiful.ai (beautiful.ai/pricing): AI generated presentations, Smart
--   Slides that format themselves, over 300 layouts, custom themes, a 14 day
--   free trial and paid plans, no free plan.
-- - Plus AI (plusai.com): an add-on that works inside PowerPoint and Google
--   Slides, makes and edits slides with AI, turns PDFs and Word documents into
--   presentations, free trial then paid plans.
-- - Napkin AI (napkin.ai/pricing): turns text into diagrams and visuals,
--   imports PPT, DOC, PDF, HTML and MD, exports PNG and PDF on the free plan
--   (with Napkin branding), PPT and SVG on paid plans.
--
-- ONE BATCH. The three new tools have source admin_seed and submitted_at
-- 2026-11-27 12:00:00+00, so they can be found or removed in one query.
-- Gamma and Canva keep their own submitted_at and first category.

insert into public.categories (slug, name, description, sort_order) values
  ('presentations', 'Presentations', 'Make slide decks and presentation visuals from a prompt, a document or your notes.', 55)
on conflict (slug) do nothing;

insert into public.tools
  (slug, name, tagline, description, website_url, pricing, pricing_model, tags, features, platforms, status, source, submitted_at, published_at)
values
  ('beautiful-ai','Beautiful.ai','AI presentation maker whose slides format themselves.','Describe your presentation and Beautiful.ai generates the slides, then its Smart Slides keep the layout tidy as you add or move content. Over 300 slide layouts, custom brand themes, AI images and writing help. Made for professional decks without design skills.','https://www.beautiful.ai','14 day free trial, then paid plans. No free plan.','paid',
   array['presentations','slides','design'],
   array['AI generated presentations','Smart Slides that auto format','Over 300 slide layouts','Custom brand themes','AI image generation'],
   array['Web'],'approved','admin_seed','2026-11-27 12:00:00+00','2026-11-27 12:00:00+00'),
  ('plus-ai','Plus AI','Makes and edits slides with AI inside PowerPoint and Google Slides.','An add-on for PowerPoint and Google Slides that creates a presentation from a prompt and edits and formats slides with AI, so you keep working in the app you already use. It can also turn PDFs and Word documents into presentations, and works with your own templates.','https://plusai.com','Free trial, then paid plans.','paid',
   array['presentations','slides','powerpoint','google-slides'],
   array['Works inside PowerPoint and Google Slides','Presentation from a prompt','PDF and Word to presentation','Uses your existing templates','AI slide formatting'],
   array['Web','Windows','macOS'],'approved','admin_seed','2026-11-27 12:00:00+00','2026-11-27 12:00:00+00'),
  ('napkin-ai','Napkin AI','Turns your text into diagrams and visuals for slides and documents.','Paste your text and Napkin AI turns it into diagrams, flowcharts and infographics you can edit, ready to drop into a presentation or a document. Imports PPT, DOC, PDF, HTML and Markdown files. The free plan exports PNG and PDF with Napkin branding; paid plans add PPT and SVG export.','https://www.napkin.ai','Free plan with weekly AI credits. Paid plans add more credits and exports.','freemium',
   array['presentations','diagrams','visuals','infographics'],
   array['Text to diagrams and visuals','Editable visuals','Import PPT, DOC, PDF, HTML, MD','PNG and PDF export','Built in styles and icons'],
   array['Web'],'approved','admin_seed','2026-11-27 12:00:00+00','2026-11-27 12:00:00+00')
on conflict (slug) do nothing;

insert into public.tool_categories (tool_id, category_id)
select t.id, c.id
from public.tools t
join public.categories c on c.slug = 'presentations'
where t.slug in ('beautiful-ai', 'plus-ai', 'napkin-ai', 'gamma', 'canva')
on conflict do nothing;

-- Search document frequencies include the new words.
select public.refresh_tool_terms();
