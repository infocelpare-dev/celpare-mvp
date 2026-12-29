-- The large models released since September 2026, Claude Opus 5.6 first (founder
-- 2026-12-29). Every number is OpenRouter's listing, read 2026-12-29, and each
-- row cites it. Descriptions say what the maker says the model is for; nothing
-- here ranks a model or claims a benchmark.
--
-- Data only. Running it twice changes nothing: existing slugs and facts stay.

insert into public.models (slug, name, provider, description, family, api_model_id, context_window,
  max_output_tokens, modalities, output_modalities, input_price_per_m, output_price_per_m,
  cached_input_price_per_m, cache_write_price_per_m, batch_input_price_per_m, batch_output_price_per_m,
  pricing_note, pricing_source_url, pricing_verified_at, open_weights, tags, website_url,
  status, source, submitted_at)
values
 ('claude-opus-5-6', 'Claude Opus 5.6', 'Anthropic',
  'Anthropic''s flagship model for demanding reasoning, coding and long running agentic work. Succeeds Claude Opus 5.5 at the same price.',
  'Claude', 'anthropic/claude-opus-5.6', 1000000, 128000, '{text,image,file}', '{text}',
  4, 20, 0.2, 5, 2, 10,
  'Cache writes held for 1 hour cost $8 per 1M tokens. Web search $0.01 per request.', 'https://openrouter.ai/anthropic/claude-opus-5.6', now(), null, '{reasoning,coding,agents}', 'https://www.anthropic.com/claude',
  'approved', 'import', now()),
 ('claude-sonnet-5-6', 'Claude Sonnet 5.6', 'Anthropic',
  'Anthropic''s Sonnet class model for high volume coding, agents and everyday knowledge work. Succeeds Claude Sonnet 5.5 at the same price.',
  'Claude', 'anthropic/claude-sonnet-5.6', 1000000, 128000, '{text,image,file}', '{text}',
  2, 10, 0.1, 2.5, 1, 5,
  'Cache writes held for 1 hour cost $4 per 1M tokens. Web search $0.01 per request.', 'https://openrouter.ai/anthropic/claude-sonnet-5.6', now(), null, '{coding,agents}', 'https://www.anthropic.com/claude',
  'approved', 'import', now()),
 ('claude-sonnet-5-5', 'Claude Sonnet 5.5', 'Anthropic',
  'Anthropic''s Sonnet class model for well scoped everyday work, such as building features and fixing bugs. Succeeded by Claude Sonnet 5.6.',
  'Claude', 'anthropic/claude-sonnet-5.5', 1000000, 128000, '{text,image,file}', '{text}',
  2, 10, 0.1, 2.5, 1, 5,
  'Cache writes held for 1 hour cost $4 per 1M tokens. Web search $0.01 per request.', 'https://openrouter.ai/anthropic/claude-sonnet-5.5', now(), null, '{coding}', 'https://www.anthropic.com/claude',
  'approved', 'import', now()),
 ('claude-haiku-5-5', 'Claude Haiku 5.5', 'Anthropic',
  'Anthropic''s small, fast model for high volume, cost sensitive work such as summarizing, subagents and browser use.',
  'Claude', 'anthropic/claude-haiku-5.5', 1000000, 128000, '{text,image,file}', '{text}',
  0.1, 0.5, 0.01, 0.125, 0.05, 0.25,
  'Prompts over 100K tokens: $0.50 input, $2.50 output, $0.05 cache read per 1M. Cache writes held for 1 hour cost $0.20 per 1M tokens. Web search $0.01 per request.', 'https://openrouter.ai/anthropic/claude-haiku-5.5', now(), null, '{budget}', 'https://www.anthropic.com/claude',
  'approved', 'import', now()),
 ('gpt-6-3-astra', 'GPT-6.3 Astra', 'OpenAI',
  'The flagship model in OpenAI''s GPT-6.3 series, for the hardest coding, engineering and professional work. Accepts audio as well as text, images and files.',
  'GPT-6', 'openai/gpt-6.3-astra', 1050000, 128000, '{text,image,file,audio}', '{text}',
  8, 40, 0.4, 10, 4, 20,
  'Prompts over 272K tokens: $16 input, $60 output, $0.80 cache read per 1M. Web search $0.01 per request.', 'https://openrouter.ai/openai/gpt-6.3-astra', now(), null, '{reasoning,coding,agents}', 'https://openai.com',
  'approved', 'import', now()),
 ('gpt-6-2-astra', 'GPT-6.2 Astra', 'OpenAI',
  'The flagship model in OpenAI''s GPT-6.2 series, for engineering, professional work and scientific research.',
  'GPT-6', 'openai/gpt-6.2-astra', 1050000, 128000, '{text,image,file}', '{text}',
  8, 40, 0.4, 10, 4, 20,
  'Prompts over 272K tokens: $16 input, $60 output, $0.80 cache read per 1M. Web search $0.01 per request.', 'https://openrouter.ai/openai/gpt-6.2-astra', now(), null, '{reasoning,coding}', 'https://openai.com',
  'approved', 'import', now()),
 ('gpt-6-2-sol', 'GPT-6.2 Sol', 'OpenAI',
  'An efficient, versatile OpenAI model for everyday work, below GPT-6.2 Astra. An upgrade to GPT-6.1 Sol.',
  'GPT-6', 'openai/gpt-6.2-sol', 1050000, 128000, '{text,image,file}', '{text}',
  2, 10, 0.1, 2.5, 1, 5,
  'Prompts over 272K tokens: $4 input, $15 output, $0.20 cache read per 1M. Web search $0.01 per request.', 'https://openrouter.ai/openai/gpt-6.2-sol', now(), null, '{reasoning,coding}', 'https://openai.com',
  'approved', 'import', now()),
 ('gpt-6-1-terra', 'GPT-6.1 Terra', 'OpenAI',
  'The mid tier model in OpenAI''s GPT-6.1 series, priced below Sol, for everyday agent, coding and writing work.',
  'GPT-6', 'openai/gpt-6.1-terra', 1050000, 128000, '{text,image,file}', '{text}',
  1, 5, 0.05, 1.25, 0.5, 2.5,
  'Prompts over 272K tokens: $2 input, $7.50 output, $0.10 cache read per 1M. Web search $0.01 per request.', 'https://openrouter.ai/openai/gpt-6.1-terra', now(), null, '{coding,budget}', 'https://openai.com',
  'approved', 'import', now()),
 ('gpt-6-luna', 'GPT-6 Luna', 'OpenAI',
  'The fast, low cost model in OpenAI''s GPT-6 series, for chat, classification and light agent work at high volume.',
  'GPT-6', 'openai/gpt-6-luna', 1050000, 128000, '{text,image,file}', '{text}',
  0.1, 0.5, 0.01, 0.125, 0.05, 0.25,
  'Prompts over 272K tokens: $0.20 input, $0.75 output, $0.02 cache read per 1M. Web search $0.01 per request.', 'https://openrouter.ai/openai/gpt-6-luna', now(), null, '{budget}', 'https://openai.com',
  'approved', 'import', now()),
 ('gemini-helium', 'Gemini Helium', 'Google',
  'Google''s successor to Gemini Hydrogen. Reads text, images, audio, PDFs and video and writes text.',
  'Gemini', 'google/gemini-helium', 1048576, 65536, '{text,image,file,audio,video}', '{text}',
  1.5, 7.5, 0.075, null, 0.75, 3.75,
  'Web search $0.014 per request.', 'https://openrouter.ai/google/gemini-helium', now(), null, '{multimodal,budget}', 'https://deepmind.google/models/gemini/',
  'approved', 'import', now()),
 ('gemini-4-argon', 'Gemini 4 Argon', 'Google',
  'A Gemini 4 reasoning model from Google for complex software engineering, mathematics, science and multi step agents.',
  'Gemini', 'google/gemini-4-argon', 1048576, 943718, '{text,image,file,audio,video}', '{text}',
  4, 20, 0.2, null, 2, 10,
  'Web search $0.014 per request.', 'https://openrouter.ai/google/gemini-4-argon', now(), null, '{reasoning,coding,agents}', 'https://deepmind.google/models/gemini/',
  'approved', 'import', now()),
 ('gemini-4-neon', 'Gemini 4 Neon', 'Google',
  'A fast, mid priced Gemini 4 model from Google, built for coding and agentic work.',
  'Gemini', 'google/gemini-4-neon', 1048576, 943718, '{text,image,file,audio,video}', '{text}',
  3, 15, 0.15, null, 1.5, 7.5,
  'Web search $0.014 per request.', 'https://openrouter.ai/google/gemini-4-neon', now(), null, '{coding}', 'https://deepmind.google/models/gemini/',
  'approved', 'import', now()),
 ('gemini-4-hydrogen', 'Gemini 4 Hydrogen', 'Google',
  'The high efficiency model of Google''s Gemini 4 family, for high throughput agents and coding at lower cost.',
  'Gemini', 'google/gemini-4-hydrogen', 1048576, 943718, '{text,image,file,audio,video}', '{text}',
  1.5, 7.5, 0.075, null, 0.75, 3.75,
  'Web search $0.014 per request.', 'https://openrouter.ai/google/gemini-4-hydrogen', now(), null, '{budget}', 'https://deepmind.google/models/gemini/',
  'approved', 'import', now()),
 ('muse-wonder', 'Muse Wonder', 'Meta',
  'A frontier reasoning model from Meta for complex personal and professional agent work. Reads text, images, video, audio and PDFs.',
  'Muse', 'meta/muse-wonder', 1048576, 943718, '{text,image,file,audio,video}', '{text}',
  4, 20, 0.2, null, null, null,
  'Web search $0.0025 per request.', 'https://openrouter.ai/meta/muse-wonder', now(), null, '{reasoning,agents,multimodal}', 'https://ai.meta.com',
  'approved', 'import', now()),
 ('qwen4-max', 'Qwen4 Max', 'Alibaba',
  'The flagship model in Alibaba''s Qwen4 series. Reads text, images and video, with reasoning on by default.',
  'Qwen', 'qwen/qwen4-max', 1000000, 131072, '{text,image,video}', '{text}',
  1.425, 4.275, 0.07125, 1.78125, null, null,
  null, 'https://openrouter.ai/qwen/qwen4-max', now(), null, '{reasoning,multimodal}', 'https://qwen.ai',
  'approved', 'import', now()),
 ('kimi-k3-1-pro', 'Kimi K3.1 Pro', 'Moonshot AI',
  'Moonshot AI''s flagship open weight multimodal reasoning model, built for long running coding work. Succeeds Kimi K3.',
  'Kimi', 'moonshotai/kimi-k3.1-pro', 1048576, 943718, '{text,image,video}', '{text}',
  0.3, 8, 0.15, null, 0.372, 5.583,
  null, 'https://openrouter.ai/moonshotai/kimi-k3.1-pro', now(), true, '{reasoning,coding,open-weights}', 'https://www.moonshot.ai',
  'approved', 'import', now()),
 ('kimi-k3-2-flash', 'Kimi K3.2 Flash', 'Moonshot AI',
  'A fast, cost efficient multimodal reasoning model from Moonshot AI, the first Flash tier in the Kimi family.',
  'Kimi', 'moonshotai/kimi-k3.2-flash', 1048576, 943718, '{text,image,video}', '{text}',
  0.3, 1.2, 0.006, null, null, null,
  null, 'https://openrouter.ai/moonshotai/kimi-k3.2-flash', now(), null, '{budget}', 'https://www.moonshot.ai',
  'approved', 'import', now()),
 ('glm-5-4', 'GLM 5.4', 'Z.ai',
  'Z.ai''s flagship model and its first with native vision, for reasoning and coding.',
  'GLM', 'z-ai/glm-5.4', 1048576, 943718, '{text,image,video}', '{text}',
  1.4, 4.4, 0.26, null, null, null,
  null, 'https://openrouter.ai/z-ai/glm-5.4', now(), true, '{reasoning,coding,open-weights}', 'https://z.ai',
  'approved', 'import', now()),
 ('mistral-large-4', 'Mistral Large 4', 'Mistral AI',
  'A multimodal model from Mistral AI for reasoning, coding and agent work. Reads text and images.',
  'Mistral', 'mistralai/mistral-large-4-0', 1048576, 262144, '{text,image}', '{text}',
  0.7, 2.1, 0.07, null, null, null,
  null, 'https://openrouter.ai/mistralai/mistral-large-4-0', now(), true, '{reasoning,coding,open-weights}', 'https://mistral.ai',
  'approved', 'import', now()),
 ('minimax-m4', 'MiniMax M4', 'MiniMax',
  'MiniMax''s flagship open weight multimodal reasoning model, for demanding agent work and complex software engineering.',
  'MiniMax', 'minimax/minimax-m4', 1048576, 524288, '{text,image,video}', '{text}',
  0.8, 3.1, 0.05, null, null, null,
  null, 'https://openrouter.ai/minimax/minimax-m4', now(), true, '{reasoning,agents,open-weights}', 'https://www.minimax.io',
  'approved', 'import', now()),
 ('nemotron-3-5-super-vl', 'Nemotron 3.5 Super VL', 'NVIDIA',
  'An open multimodal mixture of experts model from NVIDIA that reads text, images, documents, screenshots and video.',
  'Nemotron', 'nvidia/nemotron-3.5-super-vl', 1048576, 943718, '{text,image,video}', '{text}',
  0.15, 0.47, 0.02, null, null, null,
  null, 'https://openrouter.ai/nvidia/nemotron-3.5-super-vl', now(), true, '{multimodal,open-weights}', 'https://www.nvidia.com',
  'approved', 'import', now())
on conflict (slug) do nothing;

-- Gemini 4 Carbon was added at its launch price, before the listing had it.
update public.models set input_price_per_m = 4, output_price_per_m = 20, cached_input_price_per_m = 0.2,
  batch_input_price_per_m = 2, batch_output_price_per_m = 10, api_model_id = 'google/gemini-4-carbon',
  context_window = 1048576, max_output_tokens = 943718, modalities = '{text,image,file,audio,video}',
  description = 'Google DeepMind''s frontier Gemini 4 model, announced on 2026-10-28, built for long running coding, agentic and complex reasoning work.',
  lifecycle = null, pricing_note = 'Web search $0.014 per request.',
  pricing_source_url = 'https://openrouter.ai/google/gemini-4-carbon', pricing_verified_at = now()
where slug = 'gemini-4-carbon' and api_model_id is null;

-- What each accepts and supports. All of them list reasoning, tools and structured outputs.
insert into public.compare_facts (model_id, attribute, value_flag, source_label, source_url, verified_at, source)
select m.id, f.attr, f.flag, 'OpenRouter model listing', m.pricing_source_url, now(), 'import'
from public.models m
cross join lateral (values ('reasoning', true), ('tool_calling', true), ('structured_outputs', true),
  ('vision', 'image' = any(m.modalities)), ('audio_input', 'audio' = any(m.modalities)),
  ('video_input', 'video' = any(m.modalities))) f(attr, flag)
where m.slug = any('{claude-opus-5-6,claude-sonnet-5-6,claude-sonnet-5-5,claude-haiku-5-5,gpt-6-3-astra,gpt-6-2-astra,gpt-6-2-sol,gpt-6-1-terra,gpt-6-luna,gemini-helium,gemini-4-argon,gemini-4-neon,gemini-4-hydrogen,muse-wonder,qwen4-max,kimi-k3-1-pro,kimi-k3-2-flash,glm-5-4,mistral-large-4,minimax-m4,nemotron-3-5-super-vl}'::text[])
  and not exists (select 1 from public.compare_facts x where x.model_id = m.id and x.attribute = f.attr);

insert into public.compare_facts (model_id, attribute, value_text, source_label, source_url, verified_at, source)
select m.id, f.attr, f.txt, 'OpenRouter model listing', m.pricing_source_url, now(), 'import'
from (values
  ('{claude-opus-5-6,claude-sonnet-5-6,claude-sonnet-5-5,claude-haiku-5-5}'::text[], '{max_completion_tokens,parallel_tool_calls,reasoning_effort,stop,verbosity}'::text[]),
  ('{gpt-6-3-astra,gpt-6-2-astra,gpt-6-2-sol,gpt-6-luna}'::text[], '{max_completion_tokens,reasoning_effort,seed,verbosity}'::text[]),
  ('{gpt-6-1-terra}'::text[], '{max_completion_tokens,parallel_tool_calls,reasoning_effort,seed,verbosity}'::text[]),
  ('{gemini-helium,gemini-4-argon,gemini-4-neon,gemini-4-hydrogen}'::text[], '{reasoning_effort,seed,stop,temperature,top_p}'::text[]),
  ('{muse-wonder}'::text[], '{max_completion_tokens,reasoning_effort,repetition_penalty,seed,temperature,top_k,top_p}'::text[]),
  ('{qwen4-max}'::text[], '{frequency_penalty,logprobs,parallel_tool_calls,presence_penalty,reasoning_effort,seed,stop,temperature,top_k,top_logprobs,top_p}'::text[]),
  ('{kimi-k3-1-pro}'::text[], '{frequency_penalty,logit_bias,logprobs,max_completion_tokens,min_p,parallel_tool_calls,presence_penalty,reasoning_effort,repetition_penalty,seed,stop,temperature,top_k,top_logprobs,top_p}'::text[]),
  ('{kimi-k3-2-flash}'::text[], '{frequency_penalty,logprobs,presence_penalty,reasoning_effort,stop,temperature,top_logprobs,top_p}'::text[]),
  ('{glm-5-4}'::text[], '{frequency_penalty,logit_bias,logprobs,min_p,parallel_tool_calls,presence_penalty,reasoning_effort,repetition_penalty,seed,stop,strict_tool_schemas,temperature,top_k,top_logprobs,top_p}'::text[]),
  ('{mistral-large-4}'::text[], '{frequency_penalty,logprobs,parallel_tool_calls,presence_penalty,reasoning_effort,seed,stop,temperature,top_logprobs,top_p}'::text[]),
  ('{minimax-m4}'::text[], '{frequency_penalty,logit_bias,logprobs,parallel_tool_calls,presence_penalty,reasoning_effort,repetition_penalty,stop,temperature,top_k,top_logprobs,top_p}'::text[]),
  ('{nemotron-3-5-super-vl}'::text[], '{frequency_penalty,logit_bias,logprobs,min_p,parallel_tool_calls,presence_penalty,repetition_penalty,seed,stop,temperature,top_k,top_logprobs,top_p}'::text[])
) s(slugs, extra)
join public.models m on m.slug = any(s.slugs)
cross join lateral (
  select 'deploy_providers' attr, 'OpenRouter' txt
  union all
  select 'supported_parameters', p
  from unnest(s.extra || '{include_reasoning,max_tokens,reasoning,response_format,structured_outputs,tool_choice,tools}'::text[]) p
) f
where not exists (select 1 from public.compare_facts x
  where x.model_id = m.id and x.attribute = f.attr and x.value_text = f.txt);
