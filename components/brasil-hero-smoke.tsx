export function BrasilHeroSmoke() {
  return <div className="bb-cinema-smoke" aria-hidden="true">
    <div className="bb-cinema-smoke-field">
      {[1,2,3,4,5].map(layer => <span className={`bb-smoke-plume bb-smoke-plume--${layer}`} key={layer}>
        {/* One small alpha texture is shared by all independently animated layers. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brasil-burguer/hero/fumaca-v1.webp" width={640} height={960} alt="" decoding="async" fetchPriority="low"/>
      </span>)}
    </div>
  </div>;
}
