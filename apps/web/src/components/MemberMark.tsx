/**
 * 桌友会员 mark: a black tag with a gold border and gold 「会员」, like a membership card.
 * `dim` draws the same shape in grey for a non-member (for example on the quota line).
 */
export function MemberMark({
  height = 16,
  dim = false,
  className = '',
  title = '桌友会员',
}: {
  height?: number;
  dim?: boolean;
  className?: string;
  title?: string;
}) {
  const fill = dim ? '#EFE9DF' : '#1F1A15';
  const edge = dim ? '#B9AC9B' : '#D4A017';
  const ink = dim ? '#8C7E6F' : '#F2C14E';
  return (
    <svg
      role="img"
      aria-label={title}
      width={height * 2}
      height={height}
      viewBox="0 0 40 20"
      className={`inline-block shrink-0 align-middle ${className}`}
    >
      <title>{title}</title>
      <rect x=".8" y="1.3" width="38.4" height="17.4" rx="4" fill={fill} stroke={edge} strokeWidth="1.2" />
      <text
        x="20"
        y="14.2"
        textAnchor="middle"
        fontSize="10.5"
        fontWeight="800"
        fill={ink}
        letterSpacing="1"
        fontFamily='-apple-system, "PingFang SC", "Microsoft YaHei", sans-serif'
      >
        会员
      </text>
    </svg>
  );
}
