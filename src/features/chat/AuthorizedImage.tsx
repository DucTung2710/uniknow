import React, { useEffect, useState } from 'react';
import { fetchAuthorizedMediaBlobUrl } from './chatApi';

interface AuthorizedImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  src: string;
}

export const AuthorizedImage: React.FC<AuthorizedImageProps> = ({
  src,
  alt,
  className,
  ...rest
}) => {
  const [resolvedUrl, setResolvedUrl] = useState<string>(() =>
    src.startsWith('blob:') || src.startsWith('data:') ? src : ''
  );

  useEffect(() => {
    let active = true;
    if (src.startsWith('blob:') || src.startsWith('data:')) {
      setResolvedUrl(src);
      return;
    }
    fetchAuthorizedMediaBlobUrl(src)
      .then((blobUrl) => {
        if (active) setResolvedUrl(blobUrl);
      })
      .catch(() => {
        if (active) setResolvedUrl('');
      });
    return () => {
      active = false;
    };
  }, [src]);

  if (!resolvedUrl) {
    return (
      <div
        className={`animate-pulse bg-[var(--chat-surface-elevated)] border border-[var(--chat-border)] ${className || ''}`}
        aria-label={alt}
      />
    );
  }

  return <img src={resolvedUrl} alt={alt} className={className} {...rest} />;
};
