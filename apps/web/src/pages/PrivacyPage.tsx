import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { SITE_CONTACT } from '../lib/site';

const SECTIONS: Array<{ title: string; items: string[] }> = [
  {
    title: '会保存什么',
    items: [
      '游客：一个随机编号、昵称和头像。',
      '注册账号：再加上用户名，和经过加盐散列的密码。没有人能看到你的密码原文。',
      '对局：玩了哪款游戏、名次、得分、时长和同桌玩家的昵称，用来显示战绩。',
      '聚会战报会累计同桌次数、胜负、时长、行动用时和互动次数，用于展示共同战绩与趣味评选。个人中心可关闭趣味评选。',
      '语音来自预先生成的短语，不会录制你的声音。账号也会保存你的装扮、语音包、体验领取和免费开局记录。',
      '进行中的牌局：保存在服务器上，方便断线后接着玩。《圆桌暗影》里打字的发言，也跟着牌局一起保存和删除。',
    ],
  },
  {
    title: '不会收集什么',
    items: [
      '不要手机号、邮箱、实名信息或位置。',
      '没有广告，没有第三方统计，不向其他网站发送你的数据。',
      '不记录你访问了哪些页面。IP 地址只在内存里短暂用来限制恶意请求，出错时可能出现在错误日志里。',
    ],
  },
  {
    title: '存在你设备上的东西',
    items: ['浏览器会保存登录凭证、上一个房间号、最近游戏、教学和音效开关、主动保存的房规模板和剧情游戏的结局解锁标记。《午夜失谱》的试填和划记只记在当前标签页，不会给同桌查看。链接里的站点邀请码只在当前标签页暂存，验证后清除。清除浏览器数据后，游客身份就找不回来了，想保留请绑定账号。'],
  },
  {
    title: '谁能看到',
    items: ['同一房间的玩家和观战的人，能看到你的昵称、头像和对局结果。累计战报会向同桌成员展示，常玩桌友记录只向相应玩家展示。战报图片在设备上生成，分享前请先征得桌友同意。昵称请不要写真名和联系方式。'],
  },
  {
    title: '保存多久',
    items: [
      '登录凭证 60 天不用就会失效。没有完成过对局的游客，凭证失效后会被自动删除。',
      '长时间没有动作的对局会自动解散。进行中无人在线约 12 小时后清理（桌上有桌友会员时保留 7 天），有人在线约 24 小时后清理。结算后无人在线约 30 分钟后清理房间，有人在线可继续换游戏。',
      '战绩会一直保留，直到你注销。',
    ],
  },
  {
    title: '怎么删除',
    items: [
      '在「个人资料」最下面可以注销，账号立刻删除。别人的战绩里，你的昵称会变成「已注销玩家」。',
      '数据库备份会保留一段时间（默认最近 14 份），到期自动覆盖。',
    ],
  },
];

export function PrivacyPage() {
  const navigate = useNavigate();
  return (
    <div className="app-shell max-w-lg mx-auto px-4 pt-4 pb-10">
      <button
        type="button"
        onClick={() => navigate('/')}
        className="mb-4 flex items-center gap-1.5 rounded-xl bg-[#FFFDF9] border border-[#E7DFD1] px-3 py-2 text-xs font-semibold text-[#2C241D]"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>返回大厅</span>
      </button>
      <article className="rounded-3xl bg-[#FFFDF9] border border-[#E7DFD1] p-5 shadow-xs">
        <h1 className="text-lg font-extrabold text-[#2C241D]">隐私说明</h1>
        <p className="mt-1 text-xs text-[#786B5D]">这是一个好友线上桌游空间，只保存对局、战绩与会员兑换必需的数据。如有版权、合规或内容反馈，请通过下方联系方式告知，我们核实后会及时处理。</p>
        {SECTIONS.map((s) => (
          <section key={s.title} className="mt-4">
            <h2 className="text-sm font-bold text-[#2C241D]">{s.title}</h2>
            <ul className="mt-1 list-disc pl-5 space-y-1 text-[13px] leading-relaxed text-[#3B2F25]">
              {s.items.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </section>
        ))}
        <section className="mt-4">
          <h2 className="text-sm font-bold text-[#2C241D]">联系</h2>
          <p className="mt-1 text-[13px] text-[#3B2F25] [overflow-wrap:anywhere]">
            {SITE_CONTACT || '维护者暂未在页面公开邮箱，如需反馈请通过邀请渠道或好友群联系。'}
          </p>
        </section>
      </article>
    </div>
  );
}
