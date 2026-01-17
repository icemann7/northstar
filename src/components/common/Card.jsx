function Card({ children, className = '' }) {
  return (
    <div className={`card ${className}`}>
      {children}
    </div>
  )
}

function CardHeader({ title, icon: Icon, actions, children }) {
  return (
    <div className="card-header">
      <div className="card-title">
        {Icon && <Icon className="card-title-icon" size={18} />}
        {title}
      </div>
      {actions && <div className="card-actions">{actions}</div>}
      {children}
    </div>
  )
}

function CardBody({ children, noPadding = false }) {
  return (
    <div className={`card-body ${noPadding ? 'no-padding' : ''}`}>
      {children}
    </div>
  )
}

Card.Header = CardHeader
Card.Body = CardBody

export default Card
