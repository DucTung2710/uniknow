import React, { useState } from 'react';
import { Check, Copy, KeyRound, MessageCircle, Search, UserCheck, UserPlus } from 'lucide-react';
import { chatApi } from './chatApi';
import { ChatAvatar } from './ChatAvatar';
import { RoleBadge } from './RoleBadge';
import type { ChatFriendRequest, ChatUser } from './types';

interface FriendStatusControlProps {
  targetUser: ChatUser;
  isFriend: boolean;
  incomingReq?: ChatFriendRequest;
  outgoingReq?: ChatFriendRequest;
  onStartDirectMessage: (user: ChatUser) => void;
  onSendFriendRequest: (user: ChatUser) => void;
  onRespondFriendRequest: (
    requestId: string,
    action: 'accept' | 'reject' | 'cancel',
    partnerName?: string
  ) => void;
}

/** Shared friend-action button used across directory cards, search results, and code lookup. */
export const FriendStatusControl: React.FC<FriendStatusControlProps> = ({
  targetUser,
  isFriend,
  incomingReq,
  outgoingReq,
  onStartDirectMessage,
  onSendFriendRequest,
  onRespondFriendRequest,
}) => {
  if (isFriend) {
    return (
      <div className="flex items-center gap-1.5 shrink-0">
        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 text-[11px] font-semibold">
          <UserCheck className="w-3.5 h-3.5" />
          <span>Bạn bè</span>
        </span>
        <button
          type="button"
          onClick={() => onStartDirectMessage(targetUser)}
          className="px-2.5 py-1.5 rounded-lg bg-[var(--chat-accent-soft)] text-[var(--chat-accent)] hover:bg-[var(--chat-accent)] hover:text-white text-xs font-bold transition-all duration-150 flex items-center gap-1 cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--chat-accent)]"
        >
          <MessageCircle className="w-3.5 h-3.5" />
          <span>Nhắn tin</span>
        </button>
      </div>
    );
  }

  if (incomingReq) {
    return (
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => onRespondFriendRequest(incomingReq.id, 'accept', targetUser.fullName)}
          className="px-2.5 py-1.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold flex items-center gap-1 cursor-pointer transition-all duration-150"
        >
          <Check className="w-3.5 h-3.5" />
          <span>Đồng ý</span>
        </button>
        <button
          type="button"
          onClick={() => onRespondFriendRequest(incomingReq.id, 'reject', targetUser.fullName)}
          className="px-2.5 py-1.5 rounded-lg border text-xs font-semibold hover:border-rose-500 hover:text-rose-500 cursor-pointer transition-all duration-150"
          style={{ borderColor: 'var(--chat-border)', color: 'var(--chat-sub)' }}
        >
          Từ chối
        </button>
      </div>
    );
  }

  if (outgoingReq) {
    return (
      <button
        type="button"
        onClick={() => onRespondFriendRequest(outgoingReq.id, 'cancel', targetUser.fullName)}
        className="px-3 py-1.5 rounded-lg border text-xs font-semibold hover:border-rose-500 hover:text-rose-500 shrink-0 cursor-pointer transition-all duration-150"
        style={{ borderColor: 'var(--chat-border)', color: 'var(--chat-sub)' }}
      >
        Thu hồi lời mời
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => onSendFriendRequest(targetUser)}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--chat-accent)] hover:bg-[var(--chat-accent-strong)] text-white text-xs font-bold shrink-0 cursor-pointer transition-all duration-150 active:scale-[0.98]"
    >
      <UserPlus className="w-3.5 h-3.5" />
      <span>Kết bạn</span>
    </button>
  );
};

interface FriendCodeLookupPanelProps {
  currentUser: ChatUser;
  friendIdSet: Set<string>;
  incomingRequestByUserId: Map<string, ChatFriendRequest>;
  outgoingRequestByUserId: Map<string, ChatFriendRequest>;
  onStartDirectMessage: (user: ChatUser) => void;
  onSendFriendRequest: (user: ChatUser) => void;
  onRespondFriendRequest: (
    requestId: string,
    action: 'accept' | 'reject' | 'cancel',
    partnerName?: string
  ) => void;
  onAfterAction?: () => void;
}

/** Personal friend-code card and code/MSHS lookup form shared between modal and Contacts hub. */
export const FriendCodeLookupPanel: React.FC<FriendCodeLookupPanelProps> = ({
  currentUser,
  friendIdSet,
  incomingRequestByUserId,
  outgoingRequestByUserId,
  onStartDirectMessage,
  onSendFriendRequest,
  onRespondFriendRequest,
  onAfterAction,
}) => {
  const [codeQuery, setCodeQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ChatUser | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const handleCopy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Clipboard unavailable in insecure context
    }
  };

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = codeQuery.trim().toUpperCase();
    setError('');
    setResult(null);
    if (!clean) {
      setError('Vui lòng nhập mã kết bạn (UK-...) hoặc MSHS.');
      return;
    }
    setLoading(true);
    try {
      const res = await chatApi.lookupFriendByCode(clean);
      setResult(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tìm thấy tài khoản.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div
        className="p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3"
        style={{
          backgroundColor: 'var(--chat-surface-elevated)',
          borderColor: 'var(--chat-border)',
        }}
      >
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[var(--chat-accent)]">
            <KeyRound className="w-3.5 h-3.5" />
            <span>Mã kết bạn của bạn (1 mã duy nhất)</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-1 rounded-lg bg-[var(--chat-surface)] border border-[var(--chat-active-border)] font-mono text-xs font-extrabold text-[var(--chat-accent)] select-all">
              {currentUser.friendCode || 'Đang cấp'}
            </span>
            {currentUser.schoolStudentCode && (
              <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/30 font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
                MSHS: {currentUser.schoolStudentCode}
              </span>
            )}
          </div>
        </div>
        {currentUser.friendCode && (
          <button
            type="button"
            onClick={() => void handleCopy(currentUser.friendCode!)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold hover:border-[var(--chat-accent)] hover:text-[var(--chat-accent)] cursor-pointer transition"
            style={{
              backgroundColor: 'var(--chat-surface)',
              borderColor: 'var(--chat-border)',
            }}
          >
            {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedCode ? 'Đã sao chép' : 'Sao chép mã'}</span>
          </button>
        )}
      </div>

      <form onSubmit={(e) => void handleLookup(e)} className="space-y-2">
        <div className="flex items-center gap-2">
          <div
            className="flex items-center gap-2 flex-1 px-3 h-10 rounded-xl border focus-within:border-[var(--chat-accent)] transition"
            style={{
              backgroundColor: 'var(--chat-surface)',
              borderColor: 'var(--chat-border)',
            }}
          >
            <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--chat-muted)' }} />
            <input
              type="text"
              value={codeQuery}
              onChange={(e) => {
                setCodeQuery(e.target.value.toUpperCase());
                if (error) setError('');
              }}
              placeholder="Nhập mã kết bạn (UK-...) hoặc MSHS do trường cấp..."
              className="w-full bg-transparent text-xs font-mono uppercase focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="chat-send-btn h-10 px-4 rounded-xl text-white text-xs font-bold shrink-0 cursor-pointer disabled:opacity-60"
          >
            {loading ? 'Đang tìm...' : 'Tìm kiếm'}
          </button>
        </div>
        {error && <p className="text-xs text-rose-500 font-semibold">{error}</p>}
      </form>

      {result && (
        <div
          className="p-3 rounded-xl border flex flex-wrap items-center justify-between gap-3"
          style={{
            backgroundColor: 'var(--chat-surface)',
            borderColor: 'var(--chat-active-border)',
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <ChatAvatar
              name={result.fullName}
              avatar={result.avatar}
              sizeClass="w-10 h-10"
              textSizeClass="text-sm"
              isOnline={result.isOnline}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-sm font-bold truncate">{result.fullName}</span>
                <RoleBadge role={result.role} compact />
              </div>
              <p className="text-[11px] font-mono truncate mt-0.5" style={{ color: 'var(--chat-muted)' }}>
                {result.friendCode}
                {result.schoolStudentCode ? ` · MSHS ${result.schoolStudentCode}` : ''}
                {result.className ? ` · ${result.className}` : ''}
              </p>
            </div>
          </div>

          <FriendStatusControl
            targetUser={result}
            isFriend={friendIdSet.has(result.id)}
            incomingReq={incomingRequestByUserId.get(result.id)}
            outgoingReq={outgoingRequestByUserId.get(result.id)}
            onStartDirectMessage={(u) => {
              onStartDirectMessage(u);
              onAfterAction?.();
            }}
            onSendFriendRequest={onSendFriendRequest}
            onRespondFriendRequest={onRespondFriendRequest}
          />
        </div>
      )}
    </div>
  );
};
