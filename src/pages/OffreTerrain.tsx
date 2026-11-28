import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useStore } from '../lib/store'
import { money } from '../lib/utils'
import { normaliserTelephone } from '../lib/alloca-fiscal'
import { TAUX_COMMISSION_VENTE_PCT } from '../lib/vente-terrain'

export default function OffreTerrain() {
  const { id } = useParams()
  const { listings } = useStore()
  const listing = listings.find((l) => l.id === id)
  const [nom, setNom] = useState('')
  const [tel, setTel] = useState('')
  const [offre, setOffre] = useState('')
  const [visite, setVisite] = useState('')
  const [erreur, setErreur] = useState('')
  const [envoye, setEnvoye] = useState(false)

  if (!listing) {
    return (
      <div className="page not-found">
        <h1>Terrain introuvable</h1>
        <Link to="/terrains" className="btn btn-primary">Retour aux terrains</Link>
      </div>
    )
  }

  function envoyer() {
    if (!nom.trim()) return setErreur('Votre nom est requis.')
    if (!normaliserTelephone(tel).valide) return setErreur('Numéro de téléphone invalide.')
    if (!(Number(offre) > 0)) return setErreur('Montant de l’offre invalide.')
    setErreur('')
    setEnvoye(true)
  }

  return (
    <div className="page">
      <div className="container">
        <Link to={'/annonce/' + listing.id} className="back-link">Retour au terrain</Link>
        <h1>Faire une offre</h1>
        <p><strong>{listing.title}</strong> · {listing.city}, {listing.neighborhood}</p>
        <p>Prix demandé : {money(listing.price)}</p>
        <div className="info-box">
          Aucune avance n’est demandée pour un terrain. Les pièces du terrain
          (acte de propriété, géomètre, titre foncier) sont vérifiées par l’agence.
          Les frais de l’agence ({TAUX_COMMISSION_VENTE_PCT} % de l’offre acceptée)
          sont à la charge du propriétaire.
        </div>

        {envoye ? (
          <p className="form-note success-note">
            Offre de {money(Number(offre))} enregistrée (démonstration).
            L’agence vous contacte pour la suite.
            {visite ? ' Visite physique souhaitée le ' + visite + '.' : ''}
          </p>
        ) : (
          <>
            <label className="field"><span>Votre nom</span>
              <input value={nom} onChange={(e) => setNom(e.target.value)} /></label>
            <label className="field"><span>Téléphone (+229 …)</span>
              <input value={tel} onChange={(e) => setTel(e.target.value)} /></label>
            <label className="field"><span>Montant de votre offre (FCFA)</span>
              <input type="number" value={offre} onChange={(e) => setOffre(e.target.value)} /></label>
            <label className="field"><span>Visite physique souhaitée le (optionnel)</span>
              <input type="date" value={visite} onChange={(e) => setVisite(e.target.value)} /></label>
            {erreur && <p style={{ color: '#d33' }}>{erreur}</p>}
            <button type="button" className="btn btn-primary btn-lg btn-block" onClick={envoyer}>
              Envoyer mon offre
            </button>
          </>
        )}
      </div>
    </div>
  )
}
