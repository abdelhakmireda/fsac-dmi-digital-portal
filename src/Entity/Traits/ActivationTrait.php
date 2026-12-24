<?php

namespace App\Entity\Traits;

use Doctrine\ORM\Mapping as ORM;

trait ActivationTrait
{
    #[ORM\Column(options: ['default' => true])]
    private bool $estActif = true;

    public function isEstActif(): bool
    {
        return $this->estActif;
    }

    public function setEstActif(bool $estActif): static
    {
        $this->estActif = $estActif;

        return $this;
    }

    public function activer(): static
    {
        return $this->setEstActif(true);
    }

    public function desactiver(): static
    {
        return $this->setEstActif(false);
    }
}