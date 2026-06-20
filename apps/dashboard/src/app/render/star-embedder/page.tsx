import { notFound } from 'next/navigation';
import { getStarEmbedderRenderPayload } from '@/lib/starEmbedderRenderStore';
import type { StarEmbedderRenderAttachment, StarEmbedderRenderEmbed, StarEmbedderRenderPayload } from '@/lib/starEmbedderTypes';

interface StarEmbedderRenderPageProps {
  searchParams: Promise<{ id?: string; preview?: string }>;
}

const previewPayload: StarEmbedderRenderPayload = {
  message: {
    id: '0',
    author: {
      id: '1',
      username: 'guikipt',
      displayName: 'GuikiPT',
      avatarUrl: 'https://cdn.discordapp.com/embed/avatars/0.png',
      bot: false,
      roleColor: '#f3a545'
    },
    content: 'A rendered skullboard preview with attachments, embeds, and reaction context.',
    attachments: [],
    embeds: [
      {
        id: 'preview-embed',
        title: 'Preview Embed',
        description: 'StarEmbedder render output is hosted by the Jasper dashboard.',
        color: 0xf3a545
      }
    ],
    reactions: [{ name: '💀', count: 3, isCustom: false }],
    createdAt: new Date().toISOString()
  },
  guild: { name: 'Jasper Preview' },
  channel: { name: 'general' },
  skullboard: { reactionCount: 3, reactionEmoji: '💀', messageUrl: 'https://discord.com' },
  resolved: { users: {}, roles: {}, channels: {} }
};

export default async function StarEmbedderRenderPage({ searchParams }: StarEmbedderRenderPageProps) {
  const params = await searchParams;
  const payload = params.preview === '1' ? previewPayload : params.id ? getStarEmbedderRenderPayload(params.id) : null;
  if (!payload) notFound();

  return (
    <main className="min-h-screen bg-transparent p-0 text-[#dcddde]" data-render-ready="true">
      <RenderFrame payload={payload} />
    </main>
  );
}

function RenderFrame({ payload }: { payload: StarEmbedderRenderPayload }) {
  const message = payload.message;
  const imageAttachments = message.attachments.filter(isImageAttachment);
  const fileAttachments = message.attachments.filter((attachment) => !isImageAttachment(attachment));

  return (
    <div className="star-render-frame inline-block w-[520px] bg-[#313338] p-4 font-sans text-[16px] leading-[1.35] text-[#dcddde]">
      <div className="mb-3 flex items-center gap-2 rounded-md bg-[#2b2d31] px-3 py-2 text-sm text-[#b5bac1]">
        <span className="font-semibold text-[#f3a545]">
          {payload.skullboard.reactionEmoji} {payload.skullboard.reactionCount}
        </span>
        <span>from #{payload.channel.name}</span>
      </div>

      <div className="flex items-start gap-3">
        <img className="size-10 rounded-full object-cover" src={message.author.avatarUrl} alt="" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="font-semibold" style={{ color: message.author.roleColor ?? '#ffffff' }}>
              {message.author.displayName}
            </span>
            {message.author.bot ? (
              <span className="rounded bg-[#5865f2] px-1 text-[10px] font-bold uppercase text-white">Bot</span>
            ) : null}
            <span className="text-xs text-[#949ba4]">{formatDiscordTime(message.createdAt)}</span>
            {message.editedAt ? <span className="text-xs text-[#949ba4]">(edited)</span> : null}
          </div>

          {message.reply ? <ReplyPreview reply={message.reply} /> : null}
          {message.content ? <p className="mt-1 whitespace-pre-wrap break-words text-[#dbdee1]">{message.content}</p> : null}

          {imageAttachments.length || message.stickers?.length ? (
            <div className="mt-3 grid gap-2">
              {message.stickers?.map((sticker) => (
                <img key={sticker.id} className="max-h-40 max-w-40 rounded" src={sticker.url} alt={sticker.name} />
              ))}
              {imageAttachments.map((attachment) => (
                <img
                  key={attachment.id}
                  className="max-h-[350px] max-w-full rounded-md object-contain"
                  src={attachment.url}
                  alt={attachment.name}
                />
              ))}
            </div>
          ) : null}

          {fileAttachments.length ? (
            <div className="mt-3 grid gap-2">
              {fileAttachments.map((attachment) => (
                <div key={attachment.id} className="rounded-md border border-[#3f4147] bg-[#2b2d31] px-3 py-2 text-sm text-[#b5bac1]">
                  {attachment.name}
                </div>
              ))}
            </div>
          ) : null}

          {message.embeds.length ? (
            <div className="mt-3 grid gap-2">
              {message.embeds.map((embed) => (
                <EmbedPreview key={embed.id} embed={embed} />
              ))}
            </div>
          ) : null}

          {message.reactions.length ? (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {message.reactions.map((reaction) => (
                <span
                  key={`${reaction.name}:${reaction.count}`}
                  className="inline-flex items-center gap-1 rounded-md bg-[#2b2d31] px-2 py-1 text-sm text-[#b5bac1]"
                >
                  {reaction.emojiUrl ? <img className="size-4" src={reaction.emojiUrl} alt="" /> : reaction.name}
                  {reaction.count}
                </span>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function ReplyPreview({ reply }: { reply: NonNullable<StarEmbedderRenderPayload['message']['reply']> }) {
  return (
    <div className="mt-2 flex items-center gap-2 text-sm text-[#b5bac1]">
      <div className="h-px w-8 bg-[#4e5058]" />
      <img className="size-4 rounded-full" src={reply.avatarUrl} alt="" />
      <span className="font-semibold" style={{ color: reply.roleColor ?? '#dbdee1' }}>
        {reply.authorName}
      </span>
      <span className="truncate">{reply.attachment ? 'Attachment' : reply.content}</span>
    </div>
  );
}

function EmbedPreview({ embed }: { embed: StarEmbedderRenderEmbed }) {
  return (
    <div className="max-w-[440px] rounded border-l-4 bg-[#2b2d31] p-3" style={{ borderLeftColor: colorToHex(embed.color) ?? '#4e5058' }}>
      {embed.author ? <p className="text-sm font-semibold text-white">{embed.author.name}</p> : null}
      {embed.title ? <p className="mt-1 font-semibold text-white">{embed.title}</p> : null}
      {embed.description ? <p className="mt-1 whitespace-pre-wrap break-words text-sm text-[#dbdee1]">{embed.description}</p> : null}
      {embed.fields?.length ? (
        <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
          {embed.fields.map((field) => (
            <div key={`${field.name}:${field.value}`} className={field.inline ? '' : 'col-span-2'}>
              <p className="font-semibold text-white">{field.name}</p>
              <p className="whitespace-pre-wrap break-words text-[#dbdee1]">{field.value}</p>
            </div>
          ))}
        </div>
      ) : null}
      {embed.thumbnail ? <img className="mt-2 max-h-24 rounded object-contain" src={embed.thumbnail} alt="" /> : null}
      {embed.image ? <img className="mt-2 max-h-64 rounded object-contain" src={embed.image} alt="" /> : null}
      {embed.footer ? <p className="mt-2 text-xs text-[#b5bac1]">{embed.footer.text}</p> : null}
    </div>
  );
}

function isImageAttachment(attachment: StarEmbedderRenderAttachment) {
  return attachment.contentType.startsWith('image/') || /\.(png|jpe?g|gif|webp)$/i.test(attachment.name);
}

function colorToHex(color: number | undefined) {
  if (color === undefined) return null;
  return `#${color.toString(16).padStart(6, '0')}`;
}

function formatDiscordTime(value: string) {
  return new Date(value).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}
